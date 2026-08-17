'use strict';

const inquirer = require('inquirer');
const config = require('./config');
const { getMe } = require('./api');

async function ensureAuth() {
  let cfg = config.read();

  if (process.env.SMMALL_API_KEY) {
    cfg.token = process.env.SMMALL_API_KEY;
  }

  if (!cfg.token) {
    console.log('');
    const { token } = await inquirer.prompt([
      {
        type: 'password',
        name: 'token',
        message: 'Enter your Smmall Cloud API key:',
        validate: (v) => v.trim().length > 0 || 'API key is required',
      },
    ]);
    cfg.token = token.trim();
    config.write({ token: cfg.token });
  }

  // Verify token and load profiles if domain not set
  let me;
  try {
    me = await getMe(cfg.token);
  } catch (err) {
    if (err.response?.status === 401) {
      config.write({ token: null, domain: null });
      throw new Error('Invalid or expired API key. Run the command again to re-authenticate.');
    }
    throw err;
  }

  if (!cfg.domain) {
    const profiles = (me.profiles || []).filter((p) => p.domain);
    if (profiles.length === 0) {
      throw new Error('No domains found on your account. Create one at smmall.cloud first.');
    }

    if (profiles.length === 1) {
      cfg.domain = profiles[0].domain;
    } else {
      const { domain } = await inquirer.prompt([
        {
          type: 'list',
          name: 'domain',
          message: 'Select a domain to upload to:',
          choices: profiles.map((p) => ({
            name: p.type ? `${p.domain} (${p.type})` : p.domain,
            value: p.domain,
          })),
        },
      ]);
      cfg.domain = domain;
    }
    config.write({ domain: cfg.domain });
  }

  return cfg;
}

module.exports = { ensureAuth, inquirer };
