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
  CircularProgress,
  ThemeProvider,
  createTheme,
  CssBaseline,
  IconButton,
  Tooltip,
  useMediaQuery,
  useTheme,
  GlobalStyles
} from '@mui/material';
import { 
  CheckCircle, 
  Error as ErrorIcon, 
  Pending, 
  Sync,
  Refresh,
  Terminal,
  GitHub,
  RestartAlt
} from '@mui/icons-material';
import axios from 'axios';

const API_BASE = 'http://localhost:3001/api';

const darkTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: {
      main: '#3b82f6', // blue-500
    },
    secondary: {
      main: '#f97316', // orange-500
    },
    background: {
      default: '#0f172a', // slate-900
      paper: '#1e293b',   // slate-800
    },
    success: {
      main: '#10b981', // emerald-500
    },
    error: {
      main: '#ef4444', // red-500
    },
    info: {
      main: '#06b6d4', // cyan-500
    },
  },
  typography: {
    fontFamily: '"Inter", "Fira Sans", "Roboto", "Helvetica", "Arial", sans-serif',
    h5: {
      fontWeight: 700,
      letterSpacing: '-0.02em',
    },
    h6: {
      fontWeight: 600,
    },
    subtitle2: {
      fontWeight: 600,
      textTransform: 'uppercase',
      letterSpacing: '0.05em',
      fontSize: '0.75rem',
    },
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          textTransform: 'none',
          borderRadius: 8,
          fontWeight: 600,
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          backgroundImage: 'none',
          border: '1px solid rgba(255, 255, 255, 0.05)',
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        root: {
          borderRadius: 12,
          backgroundImage: 'none',
        },
      },
    },
    MuiAppBar: {
      styleOverrides: {
        root: {
          backgroundImage: 'none',
          backgroundColor: '#0f172a',
          borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
        },
      },
    },
  },
});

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
      sx={{ fontWeight: 'bold' }}
    />
  );
};

function AppContent() {
  const [issues, setIssues] = useState([]);
  const [runs, setRuns] = useState([]);
  const [loading, setLoading] = useState(true);
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('md'));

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
    <Box sx={{ flexGrow: 1, minHeight: '100vh', display: 'flex', flexDirection: 'column', bgcolor: 'background.default' }}>
      <GlobalStyles styles={{
        '@import': "url('https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500&family=Inter:wght@400;500;600;700&display=swap')",
      }} />
      <AppBar position="sticky" elevation={0}>
        <Toolbar>
          <Box sx={{ display: 'flex', alignItems: 'center', flexGrow: 1 }}>
            <Terminal sx={{ mr: 2, color: 'primary.main' }} />
            <Typography variant="h6" component="div" sx={{ fontWeight: 'bold', letterSpacing: '0.05em', color: 'white' }}>
              SYMPHONY ORCHESTRATOR
            </Typography>
          </Box>
          <Tooltip title="Refresh Data">
            <IconButton color="inherit" onClick={fetchData}>
              <Refresh />
            </IconButton>
          </Tooltip>
        </Toolbar>
      </AppBar>

      <Container maxWidth="xl" sx={{ mt: 4, mb: 4, flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
        <Grid container spacing={4} sx={{ flexGrow: 1 }}>
          {/* Issue Tracker Column */}
          <Grid item xs={12} md={7} lg={8}>
            <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography variant="h5" sx={{ color: 'white' }}>
                Active Issues
              </Typography>
              <Chip label={`${issues.length} Issues`} size="small" color="primary" variant="filled" sx={{ borderRadius: 1 }} />
            </Box>
            
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {loading ? (
                <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
                  <CircularProgress />
                </Box>
              ) : issues.length === 0 ? (
                <Paper sx={{ p: 6, textAlign: 'center', border: '2px dashed rgba(255, 255, 255, 0.1)', bgcolor: 'transparent' }}>
                  <GitHub sx={{ fontSize: 48, mb: 2, opacity: 0.3 }} />
                  <Typography color="text.secondary" variant="h6">
                    No active GitHub issues
                  </Typography>
                  <Typography color="text.secondary" variant="body2">
                    Check your configuration or create a new issue to get started.
                  </Typography>
                </Paper>
              ) : (
                issues.map((issue) => (
                  <Card key={issue.id} sx={{ 
                    transition: 'all 0.2s ease-in-out', 
                    '&:hover': { 
                      transform: 'translateY(-2px)', 
                      borderColor: 'primary.main',
                      boxShadow: '0 4px 20px rgba(0,0,0,0.4)'
                    } 
                  }}>
                    <CardContent sx={{ p: 3 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                        <Box sx={{ flexGrow: 1, mr: 2 }}>
                          <Typography 
                            variant="subtitle2" 
                            color="primary" 
                            component="a" 
                            href={issue.url} 
                            target="_blank"
                            sx={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', mb: 0.5, '&:hover': { textDecoration: 'underline' } }}
                          >
                            <GitHub fontSize="inherit" sx={{ mr: 0.5 }} />
                            {issue.identifier}
                          </Typography>
                          <Typography variant="h6" sx={{ color: 'white', lineHeight: 1.2 }}>
                            {issue.title}
                          </Typography>
                        </Box>
                        <StatusChip status={issue.state} />
                      </Box>
                      <Typography 
                        variant="body2" 
                        color="text.secondary" 
                        sx={{ 
                          lineHeight: 1.6,
                          display: '-webkit-box',
                          WebkitLineClamp: 3,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden'
                        }}
                      >
                        {issue.description}
                      </Typography>
                      <Box sx={{ mt: 3, display: 'flex', justifyContent: 'flex-end', gap: 1.5 }}>
                        <Button 
                          variant="outlined"
                          size="small"
                          component="a"
                          href={issue.url}
                          target="_blank"
                          startIcon={<GitHub />}
                        >
                          View
                        </Button>
                        <Button 
                          variant="contained" 
                          size="small"
                          color="secondary"
                          onClick={() => handleReset(issue.id)}
                          disabled={issue.state === 'Running'}
                          startIcon={<RestartAlt />}
                        >
                          Reset
                        </Button>
                      </Box>
                    </CardContent>
                  </Card>
                ))
              )}
            </Box>
          </Grid>

          {/* Live Sessions Column */}
          <Grid item xs={12} md={5} lg={4}>
            <Box sx={{ mb: 3 }}>
              <Typography variant="h5" sx={{ color: 'white' }}>
                Live Sessions
              </Typography>
            </Box>
            <Paper sx={{ 
              p: 0, 
              height: isMobile ? 'auto' : 'calc(100vh - 180px)', 
              minHeight: isMobile ? '400px' : 'none',
              maxHeight: isMobile ? '600px' : 'none',
              display: 'flex', 
              flexDirection: 'column',
              overflow: 'hidden',
              position: isMobile ? 'relative' : 'sticky',
              top: isMobile ? 'auto' : '100px',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              bgcolor: '#000'
            }}>
              <Box sx={{ p: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', bgcolor: '#1e293b' }}>
                <Typography variant="subtitle2" sx={{ color: 'rgba(255, 255, 255, 0.6)' }}>
                  TERMINAL OUTPUT
                </Typography>
                <Box sx={{ display: 'flex', gap: 0.5 }}>
                  <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: '#ff5f56' }} />
                  <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: '#ffbd2e' }} />
                  <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: '#27c93f' }} />
                </Box>
              </Box>
              <Divider sx={{ borderColor: 'rgba(255, 255, 255, 0.1)' }} />
              <Box sx={{ flexGrow: 1, overflowY: 'auto', p: 2 }}>
                {runs.length === 0 ? (
                  <Box sx={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: 0.3 }}>
                    <Typography variant="body2" color="white">No active sessions.</Typography>
                  </Box>
                ) : (
                  runs.map((run, idx) => (
                    <Box key={idx} sx={{ mb: 4 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                        <Typography variant="caption" sx={{ fontFamily: 'monospace', color: 'primary.light', fontWeight: 'bold' }}>
                          RUN_{run.issueId.slice(0, 8).toUpperCase()}
                        </Typography>
                        <Typography variant="caption" sx={{ fontFamily: 'monospace', color: 'text.secondary' }}>
                          {run.status.toUpperCase()}
                        </Typography>
                      </Box>
                      <Box sx={{ 
                        color: '#e2e8f0', 
                        fontFamily: '"Fira Code", monospace',
                        fontSize: '0.75rem',
                        lineHeight: 1.6
                      }}>
                        {run.logs.map((log, lidx) => (
                          <Box key={lidx} sx={{ display: 'flex', gap: 1.5, mb: 0.5 }}>
                            <Typography variant="caption" sx={{ opacity: 0.4, userSelect: 'none', minWidth: '24px', textAlign: 'right' }}>{lidx + 1}</Typography>
                            <Typography variant="caption" sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all', fontFamily: 'inherit' }}>{log}</Typography>
                          </Box>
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

function App() {
  return (
    <ThemeProvider theme={darkTheme}>
      <CssBaseline />
      <AppContent />
    </ThemeProvider>
  );
}

export default App;
