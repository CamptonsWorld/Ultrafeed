# The daily briefing

`news.json` is what Ultrafeed's News shows. It's replaced once a day, and the older ones are in this branch's history. An AI writes it from published reports, so check a source before you rely on a detail.

`node tools/check-news.mjs news.json` says whether it can be shown. The two scripts are copies from `main`.
