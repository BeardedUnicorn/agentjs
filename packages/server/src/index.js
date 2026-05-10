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

dotenv.config();

const app = express();
const port = 3001;

app.use(cors());
app.use(express.json());

const WORKFLOW_PATH = path.resolve('../../WORKFLOW.md');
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

      const prompt = this.renderPrompt(issue);
      run.logs.push(`Prompt rendered successfully.`);
      run.logs.push(`Calling API (${config.runtime?.api?.model})...`);

      const response = await openai.chat.completions.create({
        model: config.runtime?.api?.model || 'gpt-4o',
        messages: [{ role: 'user', content: prompt }],
      });

      const content = response.choices[0]?.message?.content || 'No response from agent.';
      run.logs.push('--- AGENT RESPONSE ---');
      run.logs.push(content);
      
      issue.state = 'Succeeded';
      run.status = 'Succeeded';
      run.logs.push('Run completed successfully.');
    } catch (err) {
      console.error(`Agent run failed for ${issue.identifier}:`, err);
      issue.state = 'Failed';
      run.status = 'Failed';
      run.logs.push(`Error: ${err.message}`);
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
