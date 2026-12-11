#!/bin/sh
# Gives styles.css, config.js and app.js a new ?v= tag in every page, so
# browsers load the new files right after an update instead of a saved copy.
# Run this before every publish.
cd "$(dirname "$0")/../docs"
v=$(date +%Y%m%d%H%M%S)
for f in *.html; do
  sed -i '' -E "s#(href=\"styles\.css)(\?v=[0-9]+)?\"#\1?v=$v\"#; s#(src=\"(config|app)\.js)(\?v=[0-9]+)?\"#\1?v=$v\"#" "$f"
done
echo "version $v"
