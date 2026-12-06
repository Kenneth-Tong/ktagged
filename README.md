# K.Tagged Photography Studio

Ready-to-upload static site for GitHub Pages.

## Dynamic Photos & Collections
- Click **Manage Studio** on the home page (or **+ Add Photos & Collections** on Selected Work) to add photos or collections, toggle **Featured** status, reorder items (`↑` / `↓`), rename/remove collections, choose which photo gallery/folder the scroller pulls from, and **Export JSON** / **Import JSON**.

## Dedicated Scroller Folder (`assets/img/scroller/`)
- Drop images into `assets/img/scroller/` and list their filenames in `assets/js/scroller-manifest.js` (`window.SCROLLER_FOLDER_CONFIG.files = ['photo1.jpg', 'photo2.jpg']`), or serve from a host with directory listing enabled—the scroller automatically picks them up and displays them.
