# Nick Gardner: data science and AI

[![Buy me a coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/nickgardnei)

The source of my profile site: career, projects and interactive experiments in forecasting, computer
vision, retrieval, markets and MLOps. It is a static site. Every page is plain HTML, CSS and
JavaScript, and the experiments run in the browser.

Live site: https://wownicko123.github.io/

## What the experiments are

Each example says what it is: an official model run that was recorded, a model trained for this site
on public data, a historical backtest, or a teaching sketch on synthetic data. Sources, licences and
limits are given beside each one. The Markets pages are research on historical data and are not
investment advice.

## Frontier research

This section exists to keep up with the latest research. `papers/` holds a daily interactive explainer of one AI or
data science paper, filed by category. They are AI-guided: an
AI assistant chooses each paper, reads it in full and writes the explainer. To add one, put a file in
`papers/src/`, named with its date, then run `python3 papers/build.py`. That writes the page and the list for
the Frontier research section, and copies the banner and background from `index.html`.

## Credits

- Road footage: JAAD 2.0, video_0084, by Amir Rasouli, Iuliia Kotseruba and John K. Tsotsos, York
  University, used under Creative Commons Attribution 4.0. Details and changes made are in
  `assets/driving-real/ATTRIBUTION.md`.
- Charts use Plotly, loaded from cdnjs. The Markets page embeds TradingView widgets.
- Fonts: Michroma and Instrument Sans, under the SIL Open Font License.

This folder is generated from `site/` by `prepare_github_pages.py`.
