# Study Studio

Study Studio is a small web application designed to help students organise their study time and explore new topics. I created it as part of the CAWEB Front-End Development course, combining a personal data tracker with a few external APIs.

## Features

- **Overview:** daily and weekly study time, progress towards a personal goal, and a weather widget.
- **Study Log:** record past sessions or use a live timer. View your study history, monthly total, daily average, and longest and shortest sessions.
- **Vocabulary:** look up English words and save definitions for later.
- **Topic Explorer:** search Wikipedia and save interesting articles.
- **Settings:** manage subjects, change your daily goal and choose a weather location.

On the first visit, Study Studio includes two weeks of fictional study sessions, five sample words and three sample topics. The examples can be removed without affecting your own entries.

## Running the project

Open the project folder in VS Code and launch `index.html` with Live Server. Alternatively, run:

```bash
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000) in your browser.

## Technologies

The application is built with HTML, CSS and vanilla JavaScript. It uses responsive layouts to adapt to different screen sizes and Local Storage to retain study sessions, saved words, topics and settings in the browser.

## Project structure

- `index.html` — application structure
- `css/style.css` — layout and styling
- `js/study.js` — tracker, timer, settings and statistics
- `js/resources.js` — external API requests and saved resources
- `tests/check.cjs` — JavaScript tests

## External APIs

- [Open-Meteo](https://open-meteo.com/) — weather data, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- [BigDataCloud](https://www.bigdatacloud.com/) — city name when using automatic location
- [Free Dictionary API](https://dictionaryapi.dev/) — word definitions
- [Wikipedia](https://www.mediawiki.org/wiki/API:Search) — topic search

An internet connection is needed for these services. The study tracker itself works locally. Study sessions are stored in the browser; search terms, city names and, with permission, approximate location coordinates are sent to the relevant services.
