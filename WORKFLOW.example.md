---
runtime:
  polling_interval: 30
  concurrency_limit: 5
  max_retries: 3
  backoff_factor: 2
  github:
    owner: "OWNER"
    repo: "REPO"
    token: "YOUR_GITHUB_TOKEN_HERE"
  api:
    base_url: "https://api.openai.com/v1"
    model: "gpt-4o"
    api_key: "YOUR_API_KEY_HERE"
prompt_template: |
  You are an autonomous coding agent. 
  Your goal is to resolve the following issue:
  
  Issue ID: {{ identifier }}
  Title: {{ title }}
  Description: {{ description }}
  
  Please provide a step-by-step implementation plan.
---
# Workflow Instructions

1.  Analyze the task.
2.  Implement the fix.
3.  Verify the fix.
