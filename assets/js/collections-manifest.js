/* Manifest for folders under assets/img/collections/ and featured home images under assets/img/featured/.
   - Any folder in assets/img/collections/<folder-slug>/ becomes a collection (e.g., "landscape" -> "Landscape").
   - Any image in assets/img/featured/ powers the first images (Hero Slot 01 & Hero Slot 02) on the home page.
   - When served via HTTP/HTTPS (such as GitHub Pages with directory indexing or local server),
     gallery.js also dynamically discovers subfolders & image files directly from the folder URLs. */
window.COLLECTIONS_MANIFEST = {
  baseFolder: 'assets/img/collections',
  featuredFolder: 'assets/img/featured',
  featuredFiles: [],
  collections: [
    {
      id: 'landscape',
      title: 'Landscape',
      subtitle: 'Open collection photos →',
      featured: true,
      files: [
        'DSC_0022.jpeg',
        'DSC_0069.jpeg',
        'DSC_0139.jpeg',
        'DSC_0494.jpeg',
        'DSC_0549.jpeg',
        'DSC_0562.jpeg',
        'DSC_1212.jpeg',
        'DSC_1572.jpeg',
        'DSC_1888.jpeg',
        'DSC_1960.jpeg',
        'DSC_2204.jpeg',
        'DSC_3298 1.jpeg',
        'DSC_7086.jpeg'
      ]
    }
  ]
};
