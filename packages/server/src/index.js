import express from 'express';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';
import yaml from 'js-yaml';
import fs from 'fs';
import path from 'path';
import chokidar from 'chokidar';
import OpenAI from 'openai';
import { Octokit } from 'octokit';
import dotenv from 'dotenv';
import { execSync } from 'child_process';

dotenv.config();

const app = express();
const port = 3001;

app.use(cors());
app.use(express.json());

const WORKFLOW_PATH = path.resolve('../../WORKFLOW.md');
const ROOT_PATH = path.resolve('../../');
let config = {};
let promptTemplate = '';

function loadConfig() {
  try {
    const content = fs.readFileSync(WORKFLOW_PATH, 'utf8');
    const parts = content.split('---');
    if (parts.length >= 3) {
      config = yaml.load(parts[1]);
      promptTemplate = parts[2].trim();
      console.log('Configuration reloaded:', config.runtime);
    }
  } catch (err) {
    console.error('Failed to load config:', err);
  }
}

// Watch for config changes
chokidar.watch(WORKFLOW_PATH).on('change', () => {
  console.log('WORKFLOW.md changed, reloading...');
  loadConfig();
});

loadConfig();

// Tracker Data
let issues = [];

// Active runs tracking
let activeRuns = new Map();

class Orchestrator {
  constructor() {
    this.polling = false;
  }

  getOctokit() {
    return new Octokit({
      auth: process.env.GITHUB_TOKEN || config.runtime?.github?.token
    });
  }

  start() {
    if (this.polling) return;
    this.polling = true;
    console.log('Symphony Orchestrator started...');
    this.poll();
  }

  async poll() {
    while (this.polling) {
      const interval = (config.runtime?.polling_interval || 5) * 1000;
      console.log(`Polling GitHub issues (interval: ${interval / 1000}s)...`);
      await this.fetchGitHubIssues();
      this.reconcile();
      await new Promise(resolve => setTimeout(resolve, interval));
    }
  }

  async fetchGitHubIssues() {
    const { owner, repo } = config.runtime?.github || {};
    if (!owner || !repo || owner === "OWNER") {
      console.warn('GitHub owner/repo not configured in WORKFLOW.md');
      return;
    }

    try {
      const octokit = this.getOctokit();
      const { data } = await octokit.rest.issues.listForRepo({
        owner,
        repo,
        state: 'open',
      });

      // Map GitHub issues to Symphony schema
      issues = data.filter(i => !i.pull_request).map(i => {
        // Find existing state or default to Unclaimed
        const existing = issues.find(ex => ex.id === i.id.toString());
        return {
          id: i.id.toString(),
          identifier: `#${i.number}`,
          title: i.title,
          description: i.body || 'No description provided.',
          state: existing ? existing.state : 'Unclaimed',
          url: i.html_url,
          number: i.number
        };
      });
    } catch (err) {
      console.error('Failed to fetch GitHub issues:', err.message);
    }
  }

  reconcile() {
    issues.forEach(issue => {
      if (issue.state === 'Unclaimed') {
        this.claimIssue(issue);
      }
    });
  }

  claimIssue(issue) {
    console.log(`Claiming issue: ${issue.identifier}`);
    issue.state = 'Claimed';
    
    setTimeout(() => {
      this.runAgent(issue);
    }, 1000);
  }

  renderPrompt(issue) {
    let prompt = config.prompt_template || '';
    const data = {
      identifier: issue.identifier,
      title: issue.title,
      description: issue.description
    };

    Object.keys(data).forEach(key => {
      const regex = new RegExp(`{{\\s*${key}\\s*}}`, 'g');
      prompt = prompt.replace(regex, data[key]);
    });

    return prompt;
  }

  executeCommand(command, run) {
    run.logs.push(`Executing: ${command}`);
    try {
      const output = execSync(command, { 
        cwd: ROOT_PATH,
        encoding: 'utf8', 
        stdio: 'pipe' 
      });
      run.logs.push(`Output success.`);
      return output;
    } catch (err) {
      const errorMsg = err.stderr || err.stdout || err.message;
      run.logs.push(`Error executing command: ${errorMsg}`);
      throw new Error(errorMsg);
    }
  }

  async runAgent(issue) {
    console.log(`Running agent for: ${issue.identifier}`);
    issue.state = 'Running';
    
    const runId = uuidv4();
    const run = {
      id: runId,
      issueId: issue.id,
      status: 'Running',
      startTime: new Date(),
      logs: [`Started implementation run for ${issue.identifier}...`]
    };
    activeRuns.set(runId, run);

    try {
      const openai = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY || config.runtime?.api?.api_key,
        baseURL: config.runtime?.api?.base_url
      });

      const branchName = `issue-${issue.number}`;
      run.logs.push(`Creating branch: ${branchName}`);
      this.executeCommand(`git checkout -B ${branchName}`, run);

      const prompt = this.renderPrompt(issue);
      run.logs.push(`Prompt rendered successfully.`);
      run.logs.push(`Calling API (${config.runtime?.api?.model})...`);

      const response = await openai.chat.completions.create({
        model: config.runtime?.api?.model || 'gpt-4o',
        messages: [{ role: 'user', content: prompt }],
      });

      let content = response.choices[0]?.message?.content || '';
      // Support reasoning_content if it exists
      if (!content && response.choices[0]?.message?.reasoning_content) {
        content = response.choices[0]?.message?.reasoning_content;
      }
      
      if (!content) throw new Error('No response from agent.');

      run.logs.push('--- AGENT RESPONSE RECEIVED ---');
      
      // Parse sections
      const plan = content.match(/<plan>([\s\S]*?)<\/plan>/)?.[1]?.trim();
      const implementation = content.match(/<implementation>([\s\S]*?)<\/implementation>/)?.[1]?.trim();
      const prDescription = content.match(/<pr_description>([\s\S]*?)<\/pr_description>/)?.[1]?.trim();

      if (plan) {
        run.logs.push('Plan identified.');
        run.logs.push(plan);
      }

      if (implementation) {
        run.logs.push('Processing implementation...');
        
        // Robust regex to find file blocks: FILE: <path> CONTENT: <content>
        // It stops at the next FILE: marker, the end of the implementation block, or a --- separator.
        const fileBlockRegex = /FILE:\s*([^\s\n]+)[\s\n]*CONTENT:([\s\S]*?)(?=\s*FILE:|$|---)/g;
        let match;
        let found = false;

        while ((match = fileBlockRegex.exec(implementation)) !== null) {
          found = true;
          const fileName = match[1].trim();
          let fileContent = match[2].trim();

          // Handle the optional | or > often used by YAML-style responses if present
          if (fileContent.startsWith('|') || fileContent.startsWith('>')) {
            fileContent = fileContent.substring(1).trim();
          }

          const filePath = path.resolve(ROOT_PATH, fileName);
          run.logs.push(`Writing to file: ${fileName}`);
          
          try {
            fs.mkdirSync(path.dirname(filePath), { recursive: true });
            fs.writeFileSync(filePath, fileContent);
          } catch (err) {
            run.logs.push(`Failed to write ${fileName}: ${err.message}`);
          }
        }

        if (!found) {
          run.logs.push('No valid file blocks found in implementation.');
        }
      }

      run.logs.push('Committing changes...');
      this.executeCommand(`git add .`, run);
      this.executeCommand(`git commit -m "Resolve ${issue.identifier}: ${issue.title}"`, run);
      
      const { owner, repo, token } = config.runtime?.github || {};
      const pushUrl = `https://x-access-token:${token}@github.com/${owner}/${repo}.git`;
      this.executeCommand(`git push ${pushUrl} ${branchName}`, run);

      run.logs.push('Creating Pull Request...');
      const octokit = this.getOctokit();
      const { data: pr } = await octokit.rest.pulls.create({
        owner,
        repo,
        title: `Resolve ${issue.identifier}: ${issue.title}`,
        head: branchName,
        base: 'master',
        body: prDescription || `Automated resolution for ${issue.identifier}.\n\nPlan:\n${plan}`
      });

      run.logs.push(`PR created: ${pr.html_url}`);
      
      issue.state = 'Succeeded';
      run.status = 'Succeeded';
      run.logs.push('Run completed successfully.');
    } catch (err) {
      console.error(`Agent run failed for ${issue.identifier}:`, err);
      issue.state = 'Failed';
      run.status = 'Failed';
      run.logs.push(`Error: ${err.message}`);
      
      // Cleanup branch if failed
      try {
        const branchName = `issue-${issue.number}`;
        this.executeCommand(`git checkout master`, { logs: [] });
        this.executeCommand(`git branch -D ${branchName}`, { logs: [] });
      } catch (cleanupErr) {
        // Ignore cleanup errors
      }
    }
  }
}

const orchestrator = new Orchestrator();
orchestrator.start();

// API Endpoints
app.get('/api/issues', (req, res) => {
  res.json(issues);
});

app.get('/api/runs', (req, res) => {
  res.json(Array.from(activeRuns.values()));
});

app.post('/api/issues/:id/reset', (req, res) => {
  const issue = issues.find(i => i.id === req.params.id);
  if (issue) {
    issue.state = 'Unclaimed';
    res.json(issue);
  } else {
    res.status(404).json({ error: 'Issue not found' });
  }
});

app.listen(port, () => {
  console.log(`Symphony Backend listening at http://localhost:${port}`);
});
