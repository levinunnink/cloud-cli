# Smmall Cloud CLI

Upload files to [Smmall Cloud](https://smmall.cloud) from the command line.

```
smmall upload photo.png
https://yoursite.smmall.cloud/dGhpcyBpcyBhIHRlc3Q
```

## Installation

```bash
npm install -g @smmall/cli
```

## Authentication

On first use, the CLI will prompt you for an API key. You can generate one in your Smmall Cloud account settings.

Credentials are saved to `~/.smmall/config.json` so you only need to authenticate once.

You can also pass your API key as an environment variable instead of storing it:

```bash
SMMALL_API_KEY=your_api_key smmall upload file.png
```

This is useful in CI/CD pipelines or when working across multiple accounts.

## Usage

### Upload a file

```bash
smmall upload <file>
```

Shows upload progress and prints the shareable URL when complete.

**Options:**

| Flag | Description |
|------|-------------|
| `-d, --domain <domain>` | Upload to a specific domain, overriding the saved default |
| `-c, --clipboard` | Copy the resulting URL to the clipboard after upload |

**Examples:**

```bash
# Basic upload
smmall upload report.pdf

# Upload to a specific domain
smmall upload photo.png --domain mysite

# Copy URL to clipboard automatically
smmall upload video.mp4 --clipboard

# Pipe the URL to another command
smmall upload screenshot.png | pbcopy
smmall upload archive.zip | xargs open
```

Because all progress output goes to `stderr` and only the final URL goes to `stdout`, piping works without any extra flags.

### List and switch domains

```bash
smmall domains
```

Shows all domains on your account and lets you interactively switch the active one.

```bash
# Switch without the interactive prompt
smmall domains --use mysite
```

### Show current account

```bash
smmall whoami
```

### Log out

```bash
smmall logout
```

Clears all stored credentials from `~/.smmall/config.json`.

## Configuration

| Environment variable | Description |
|----------------------|-------------|
| `SMMALL_API_KEY` | API key to use instead of the stored credential |
| `SMMALL_API_URL` | Override the API base URL (default: `https://api.smmall.cloud`) |

## License

MIT
