import React, { useState, useEffect } from 'react';
import { 
  Container, 
  Typography, 
  Box, 
  Card, 
  CardContent, 
  Grid, 
  Chip, 
  Button, 
  AppBar, 
  Toolbar, 
  Paper,
  Divider,
  List,
  ListItem,
  ListItemText,
  CircularProgress
} from '@mui/material';
import { 
  PlayArrow, 
  CheckCircle, 
  Error as ErrorIcon, 
  Pending, 
  Sync,
  Refresh
} from '@mui/icons-material';
import axios from 'axios';

const API_BASE = 'http://localhost:3001/api';

const StatusChip = ({ status }) => {
  const statusConfig = {
    Unclaimed: { color: 'default', icon: <Pending fontSize="small" /> },
    Claimed: { color: 'info', icon: <Sync fontSize="small" /> },
    Running: { color: 'primary', icon: <CircularProgress size={16} sx={{ mr: 1 }} /> },
    Succeeded: { color: 'success', icon: <CheckCircle fontSize="small" /> },
    Failed: { color: 'error', icon: <ErrorIcon fontSize="small" /> },
  };

  const config = statusConfig[status] || statusConfig.Unclaimed;

  return (
    <Chip 
      label={status} 
      color={config.color} 
      icon={config.icon} 
      size="small" 
      variant="outlined" 
    />
  );
};

function App() {
  const [issues, setIssues] = useState([]);
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    try {
      const [issuesRes, runsRes] = await Promise.all([
        axios.get(`${API_BASE}/issues`),
        axios.get(`${API_BASE}/runs`)
      ]);
      setIssues(issuesRes.data);
      setRuns(runsRes.data);
      setLoading(false);
    } catch (err) {
      console.error('Failed to fetch data', err);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 2000);
    return () => clearInterval(interval);
  }, []);

  const handleReset = async (id) => {
    try {
      await axios.post(`${API_BASE}/issues/${id}/reset`);
      fetchData();
    } catch (err) {
      console.error('Failed to reset issue', err);
    }
  };

  return (
    <Box sx={{ flexGrow: 1, bgcolor: '#f5f5f5', minHeight: '100vh' }}>
      <AppBar position="static" sx={{ bgcolor: '#1a1a1a' }}>
        <Toolbar>
          <Typography variant="h6" component="div" sx={{ flexGrow: 1, fontWeight: 'bold' }}>
            SYMPHONY ORCHESTRATOR
          </Typography>
          <Button color="inherit" onClick={fetchData} startIcon={<Refresh />}>
            Refresh
          </Button>
        </Toolbar>
      </AppBar>

      <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
        <Grid container spacing={3}>
          {/* Issue Tracker Column */}
          <Grid item xs={12} md={7}>
            <Typography variant="h5" gutterBottom sx={{ fontWeight: 'medium' }}>
              GitHub Issue Tracker
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {issues.length === 0 ? (
                <Paper sx={{ p: 3, textAlign: 'center', bgcolor: 'transparent', border: '1px dashed #ccc' }}>
                  <Typography color="text.secondary">
                    No active GitHub issues found or configuration missing.
                  </Typography>
                </Paper>
              ) : (
                issues.map((issue) => (
                  <Card key={issue.id} elevation={1}>
                    <CardContent>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                        <Typography 
                          variant="subtitle2" 
                          color="primary" 
                          component="a" 
                          href={issue.url} 
                          target="_blank"
                          sx={{ textDecoration: 'none', fontWeight: 'bold' }}
                        >
                          {issue.identifier}
                        </Typography>
                        <StatusChip status={issue.state} />
                      </Box>
                      <Typography variant="h6" component="div">
                        {issue.title}
                      </Typography>
                      <Typography 
                        variant="body2" 
                        color="text.secondary" 
                        sx={{ 
                          mt: 1, 
                          display: '-webkit-box',
                          WebkitLineClamp: 3,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden'
                        }}
                      >
                        {issue.description}
                      </Typography>
                      <Box sx={{ mt: 2, display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
                        <Button 
                          size="small" 
                          variant="outlined"
                          component="a"
                          href={issue.url}
                          target="_blank"
                        >
                          View on GitHub
                        </Button>
                        <Button 
                          size="small" 
                          variant="outlined" 
                          color="secondary"
                          onClick={() => handleReset(issue.id)}
                          disabled={issue.state === 'Running'}
                        >
                          Reset State
                        </Button>
                      </Box>
                    </CardContent>
                  </Card>
                ))
              )}
            </Box>
          </Grid>

          {/* Live Sessions Column */}
          <Grid item xs={12} md={5}>
            <Typography variant="h5" gutterBottom sx={{ fontWeight: 'medium' }}>
              Live Sessions
            </Typography>
            <Paper sx={{ p: 2, height: '70vh', display: 'flex', flexDirection: 'column' }}>
              <Typography variant="subtitle2" gutterBottom color="text.secondary">
                ACTIVE RUNS & LOGS
              </Typography>
              <Divider sx={{ mb: 2 }} />
              <Box sx={{ flexGrow: 1, overflowY: 'auto' }}>
                {runs.length === 0 ? (
                  <Typography variant="body2" color="text.secondary" align="center" sx={{ mt: 4 }}>
                    No active sessions.
                  </Typography>
                ) : (
                  runs.map((run, idx) => (
                    <Box key={idx} sx={{ mb: 3 }}>
                      <Typography variant="caption" sx={{ fontFamily: 'monospace', fontWeight: 'bold' }}>
                        RUN_{run.issueId.slice(0, 8)} - {run.status}
                      </Typography>
                      <Box sx={{ 
                        bgcolor: '#0d1117', 
                        color: '#e6edf3', 
                        p: 1.5, 
                        borderRadius: 1, 
                        mt: 0.5,
                        fontFamily: 'monospace',
                        fontSize: '0.75rem',
                        maxHeight: '200px',
                        overflowY: 'auto'
                      }}>
                        {run.logs.map((log, lidx) => (
                          <div key={lidx}>{`> ${log}`}</div>
                        ))}
                      </Box>
                    </Box>
                  ))
                )}
              </Box>
            </Paper>
          </Grid>
        </Grid>
      </Container>
    </Box>
  );
}

export default App;
