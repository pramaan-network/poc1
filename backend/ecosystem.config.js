module.exports = {
  apps: [
    {
      name: "pramaan-backend",

      // Application
      script: "./index.js",
      cwd: __dirname,

      // Process
      instances: 1,
      exec_mode: "fork",
      autorestart: true,
      watch: false,
      max_memory_restart: "500M",

      // Restart policy
      min_uptime: "10s",
      max_restarts: 10,
      restart_delay: 3000,

      // Logging
      time: true,
      merge_logs: true,
      out_file: "./logs/out.log",
      error_file: "./logs/error.log",
      log_date_format: "YYYY-MM-DD HH:mm:ss",

      // Environment
      env: {
        NODE_ENV: "development",
        PORT: 4000
      },

      env_production: {
        NODE_ENV: "production",
        PORT: 4000
      }
    }
  ]
};