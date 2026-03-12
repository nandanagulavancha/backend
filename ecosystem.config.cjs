module.exports = {
  apps: [
    {
      name: 'preferences-backend',
      script: 'src/server.js',
      instances: 'max',       // one worker per CPU core
      exec_mode: 'cluster',   // Node cluster mode — shared port, parallel requests
      interpreter: 'node',
      node_args: '--experimental-vm-modules',
      env: {
        NODE_ENV: 'development',
        PORT: 4000
      },
      env_production: {
        NODE_ENV: 'production',
        PORT: 4000
      },
      max_memory_restart: '300M',
      error_file: 'logs/error.log',
      out_file: 'logs/out.log',
      merge_logs: true,
      log_date_format: 'YYYY-MM-DD HH:mm:ss'
    }
  ]
};
