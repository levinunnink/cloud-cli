#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { program } = require('commander');
const chalk = require('chalk');
const cliProgress = require('cli-progress');
const mime = require('mime-types');

const clipboardy = require('clipboardy');
const { ensureAuth } = require('../src/auth');
const { createUpload, putToS3, buildDownloadUrl } = require('../src/api');
const config = require('../src/config');

program
  .name('smmall')
  .description('Upload files to Smmall Cloud')
  .version('0.1.0');

program
  .command('upload <file>')
  .description('Upload a file and return its shareable URL')
  .option('-d, --domain <domain>', 'Domain to upload to (overrides saved default)')
  .option('-c, --clipboard', 'Copy the resulting URL to the clipboard')
  .action(async (filePath, opts) => {
    const resolved = path.resolve(filePath);

    if (!fs.existsSync(resolved)) {
      console.error(chalk.red(`File not found: ${resolved}`));
      process.exit(1);
    }

    let cfg;
    try {
      cfg = await ensureAuth();
    } catch (err) {
      console.error(chalk.red(err.message));
      process.exit(1);
    }

    const domain = opts.domain || cfg.domain;
    const fileName = path.basename(resolved);
    const mimeType = mime.lookup(resolved) || 'application/octet-stream';
    const stat = fs.statSync(resolved);
    const size = stat.size;

    const log = (...args) => process.stderr.write(args.join(' ') + '\n');

    log('');
    log(`${chalk.dim('File:')}   ${fileName}`);
    log(`${chalk.dim('Size:')}   ${formatBytes(size)}`);
    log(`${chalk.dim('Domain:')} ${domain}`);
    log('');

    let uploadData;
    try {
      uploadData = await createUpload(cfg.token, domain, { name: fileName, mimeType, size });
    } catch (err) {
      const msg = err.response?.data?.message || err.message;
      process.stderr.write(chalk.red(`Failed to initiate upload: ${msg}`) + '\n');
      process.exit(1);
    }

    const { url, code, customDomain, uploadHeaders } = uploadData;

    const bar = new cliProgress.SingleBar({
      format: `Uploading  ${chalk.cyan('{bar}')} {percentage}%  {value}/{total}`,
      barCompleteChar: '█',
      barIncompleteChar: '░',
      hideCursor: true,
      stream: process.stderr,
    });

    bar.start(size, 0, { value: formatBytes(0), total: formatBytes(size) });

    const fileBuffer = fs.readFileSync(resolved);

    try {
      await putToS3(url, fileBuffer, mimeType, uploadHeaders, (loaded, total) => {
        bar.update(loaded, { value: formatBytes(loaded), total: formatBytes(total) });
      });
    } catch (err) {
      bar.stop();
      const msg = err.response?.data || err.message;
      process.stderr.write(chalk.red(`\nUpload failed: ${msg}`) + '\n');
      process.exit(1);
    }

    bar.update(size, { value: formatBytes(size), total: formatBytes(size) });
    bar.stop();

    const downloadUrl = buildDownloadUrl(domain, code, customDomain);

    process.stderr.write(chalk.green('✓ Upload complete\n'));
    process.stdout.write(downloadUrl + '\n');

    if (opts.clipboard) {
      clipboardy.writeSync(downloadUrl);
      process.stderr.write(chalk.dim('URL copied to clipboard.\n'));
    }
  });

program
  .command('domains')
  .description('List your domains and optionally switch the active one')
  .option('-u, --use <domain>', 'Switch the active domain without prompting')
  .action(async (opts) => {
    const cfg = config.read();
    if (!cfg.token) {
      console.error(chalk.red('Not authenticated. Run: smmall upload <file>'));
      process.exit(1);
    }

    const { getMe } = require('../src/api');
    let me;
    try {
      me = await getMe(cfg.token);
    } catch (err) {
      const msg = err.response?.data?.message || err.message;
      console.error(chalk.red(`Failed to fetch domains: ${msg}`));
      process.exit(1);
    }

    const profiles = (me.profiles || []).filter((p) => p.domain);
    if (profiles.length === 0) {
      console.log(chalk.yellow('No domains found on your account.'));
      return;
    }

    if (opts.use) {
      const match = profiles.find((p) => p.domain === opts.use);
      if (!match) {
        console.error(chalk.red(`Domain "${opts.use}" not found on your account.`));
        process.exit(1);
      }
      config.write({ domain: opts.use });
      console.log(`Active domain set to ${chalk.cyan(opts.use)}`);
      return;
    }

    console.log('');
    console.log('Your domains:');
    console.log('');
    for (const p of profiles) {
      const active = p.domain === cfg.domain;
      const tag = active ? chalk.green(' ● active') : '';
      const type = p.type ? chalk.dim(` (${p.type})`) : '';
      console.log(`  ${active ? chalk.cyan(p.domain) : p.domain}${type}${tag}`);
    }
    console.log('');

    const { inquirer } = require('../src/auth');
    const answers = await inquirer.prompt([
      {
        type: 'list',
        name: 'domain',
        message: 'Switch to:',
        choices: [
          ...profiles.map((p) => ({
            name: p.type ? `${p.domain} (${p.type})` : p.domain,
            value: p.domain,
          })),
          new inquirer.Separator(),
          { name: 'Keep current', value: cfg.domain },
        ],
        default: cfg.domain,
      },
    ]);

    if (answers.domain !== cfg.domain) {
      config.write({ domain: answers.domain });
      console.log(`Active domain set to ${chalk.cyan(answers.domain)}`);
    } else {
      console.log('No change.');
    }
  });

program
  .command('logout')
  .description('Clear stored credentials')
  .action(() => {
    config.clear();
    console.log(chalk.green('Logged out. Credentials cleared.'));
  });

program
  .command('whoami')
  .description('Show the currently authenticated account')
  .action(async () => {
    const cfg = config.read();
    if (!cfg.token) {
      console.log(chalk.yellow('Not authenticated. Run: smmall upload <file>'));
      return;
    }
    const { getMe } = require('../src/api');
    try {
      const me = await getMe(cfg.token);
      console.log(`Signed in as ${chalk.cyan(me.email)}`);
      if (cfg.domain) {
        console.log(`Default domain: ${chalk.cyan(cfg.domain)}`);
      }
    } catch {
      console.log(chalk.yellow('Token appears invalid. Run: smmall logout'));
    }
  });

program.parse(process.argv);

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
