# Navierr Credit

A browser-based scanlation credit page generator. Images and presets stay on your device and are not sent to a server.

## Getting started

Run `npm install`, then `npm run dev`, and open the displayed address. To check the production build, run `npx tsc --noEmit`, `npm run build`, and `npm run preview`.

## Usage

Use the Manga, Cover, Artwork, Staff, and Presets tabs to edit the page. Enter the title, optional author, and chapter, upload a cover and background, then drag the images in the preview and adjust their zoom. The Cover tab also provides position and zoom controls; use Reset cover to restore the centered crop. Add up to four staff members and use Previous and Next to select an entry. Save a preset to restore its title, author, images, positions, zoom, and staff; the chapter remains editable when loading a preset. Select and confirm deletion of presets you no longer need. Download the result as a 1620 × 1005 PNG or WebP.

Check the QR code in the exported image with a phone before sharing it.

## Updating assets

Replace local files in `public/assets` with the original assets: `qr.png`, `lumina-logo.png`, and `mangadex.svg`. Ensure the files are valid images, not HTML. After replacing `qr.png`, run `npm run qris` to validate the static QRIS and CRC and update `src/assets/qris.json`; include that JSON in your changes. After replacing assets, rebuild and test the QR code in the exported image.
