# NC Ski Cams

A single-page directory of live ski webcams for North Carolina resorts (plus Winterplace and Snowshoe in WV).

Cameras are linked, not copied. Edit the `RESORTS` array at the top of the script in `index.html` to add or fix a resort.

## Deploy to GitHub Pages (PowerShell)

```powershell
cd nc-ski-cams
git init -b main
git add .
git commit -m "Initial NC ski cams page"
gh repo create nc-ski-cams --public --source . --push
gh api -X POST repos/:owner/nc-ski-cams/pages -f "source[branch]=main" -f "source[path]=/"
```

The site will be live in a minute or two at `https://<your-username>.github.io/nc-ski-cams/`.
