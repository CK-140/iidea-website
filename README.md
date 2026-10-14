# iIDEA website

Website source for the International Institute of Design & Entertainment Arts, Indore.

## Preview locally

Requires Python 3. From this folder, run:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open http://localhost:8000/. No build or package installation is required.

## Deploy

Copy the HTML pages, `assets/`, `.htaccess`, `robots.txt` and `sitemap.xml` into the hosting account's `public_html` folder. Include `.htaccess` and the asset-directory `index.html` files. Apache must support the directives in `.htaccess`.

The public domain is https://iidea.co.in/. Contact and application forms use separate Web3Forms public access keys. Keep both integrations when deploying.

The media section includes five videos, corrected official-logo thumbnails, caption files, summaries and transcripts. Original creator attribution and source links are included.

## Maintenance

Page content is in the HTML files. Shared navigation is in `assets/js/components.js`; media content is in `assets/js/mediaData.js`, with matching static `media-*.html` pages for direct access and search indexing. Update both when media content changes.

CSS and JavaScript use a shared `?v=` asset version. Bump that version consistently in all HTML files and the dynamic script reference in `assets/js/main.js` after asset changes. Page initialization must support both direct loads and Barba navigation.
