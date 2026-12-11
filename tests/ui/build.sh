#!/bin/sh
# Makes a copy of the app that uses the in-browser stand-in database.
cd "$(dirname "$0")"
sed "s#https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm#./mock-supabase.js#" ../../docs/app.js > app.mock.js
sed -e 's#href="styles.css[^"]*"#href="../../docs/styles.css"#' -e 's#href="favicon.svg"#href="../../docs/favicon.svg"#' -e "s#src=\"demo/#src=\"../../docs/demo/#g" -e 's#src="app.js[^"]*"#src="app.mock.js"#' -e 's#<script src="config.js[^"]*"></script>#<script>window.CT_CONFIG={supabaseUrl:"mock",supabaseAnonKey:"mock"}</script>#' ../../docs/index.html > index.html
