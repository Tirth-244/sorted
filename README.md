<a id="top"></a>

[![Contributors](https://img.shields.io/github/contributors/Tirth-244/sorted)](https://github.com/Tirth-244/sorted/graphs/contributors)
[![Forks](https://img.shields.io/github/forks/Tirth-244/sorted)](https://github.com/Tirth-244/sorted/forks)
[![Stars](https://img.shields.io/github/stars/Tirth-244/sorted)](https://github.com/Tirth-244/sorted/stargazers)
[![Issues](https://img.shields.io/github/issues/Tirth-244/sorted)](https://github.com/Tirth-244/sorted/issues)

<div align="center">
  <img src="frontend/public/logo.svg" alt="sorted logo" width="64" height="64">
  <h1>sorted</h1>
  <p>Turn goals into prioritized tasks with Google Gemini.</p>
  <p>
    <a href="https://sorted-t1rth.duckdns.org/"><strong>Live Demo</strong></a> ·
    <a href="#getting-started">Getting Started</a> ·
    <a href="#about-the-project">View Preview</a> ·
    <a href="https://github.com/Tirth-244/sorted/issues/new">Report a Bug</a> ·
    <a href="https://github.com/Tirth-244/sorted/issues/new">Request a Feature</a>
  </p>
</div>

<details>
  <summary>Table of Contents</summary>

- [About the Project](#about-the-project)
  - [Built With](#built-with)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation](#installation)
- [Usage](#usage)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)
- [Contact](#contact)
- [Acknowledgments](#acknowledgments)

</details>

## About the Project

sorted is an AI-powered task workspace. Organize tasks by status and priority, track deadlines on your dashboard, and review Gemini’s suggested changes before applying them.

![sorted sign-in screen](docs/sorted-preview.png)

### Built With

React, Tailwind CSS, FastAPI, PostgreSQL, Google Gemini, Docker Compose, and Nginx.

[Back to top](#top)

## Getting Started

### Prerequisites

- Docker with Compose
- A [Gemini API key](https://aistudio.google.com/apikey) to use the AI assistant

### Installation

1. Clone the repository and copy the environment template.

   ```bash
   git clone https://github.com/Tirth-244/sorted.git
   cd sorted
   cp .env.example .env
   ```

2. In `.env`, set `JWT_SECRET_KEY` using `openssl rand -hex 32`. Set `GEMINI_API_KEY` to your API key.
3. Start the app.

   ```bash
   docker compose up -d --build
   ```

4. Open [sorted](http://localhost) or browse the [API docs](http://localhost/docs).

[Back to top](#top)

## Usage

Create an account and add tasks in the workspace, or ask Sorted AI to break down a goal. Try “Break down my portfolio launch into tasks for this week,” then review and confirm the suggestions.

[Back to top](#top)

## Roadmap

- [ ] Automate tests and builds with GitHub Actions.
- [ ] Add service monitoring and alerts.
- [ ] Automate off-site database backups.

[Back to top](#top)

## Contributing

Open an issue to report a bug or propose a feature. To submit a change, fork the repository, create a branch, and open a pull request. [Issues](https://github.com/Tirth-244/sorted/issues) · [Contributors](https://github.com/Tirth-244/sorted/graphs/contributors)

[Back to top](#top)

## License

For licensing inquiries, contact the maintainer on GitHub.

## Contact

Tirth Raval · [GitHub](https://github.com/Tirth-244) · [Project repository](https://github.com/Tirth-244/sorted)

## Acknowledgments

README layout adapted from [Best-README-Template](https://github.com/othneildrew/Best-README-Template). Badges by [Shields.io](https://shields.io/).

[Back to top](#top)
