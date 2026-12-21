set -e
./node_modules/.bin/esbuild app.js --bundle --minify --outfile=engine.js
node -e 'let fs=require("fs"),read=x=>fs.readFileSync(x,"utf8");fs.writeFileSync("index.html",read("page").replace("<script src=\"app.js\"></script>",()=>"<script>/*"+read("node_modules/fflate/LICENSE")+"*/\n"+read("engine.js")+"</script>"))'
wc -c index.html
