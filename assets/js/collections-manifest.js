/* Manifest for folders under assets/img/collections/, assets/img/featured/, and assets/img/scroller/.
   Also includes automatic GitHub Contents API discovery when hosted on *.github.io (or configured via githubRepo)
   so any new folder or image pushed to assets/img/ appears automatically without manual edits. */
window.COLLECTIONS_MANIFEST = {
  baseFolder: 'assets/img/collections',
  featuredFolder: 'assets/img/featured',
  githubRepo: '',
  githubBranch: 'main',
  featuredFiles: [
    'DSC_0562.jpeg',
    'IMG_9470.jpeg'
  ],
  collections: [
    {
      id: 'events',
      folderName: 'events',
      title: 'Events',
      subtitle: 'Open collection photos →',
      featured: true,
      files: []
    },
    {
      id: 'landscape',
      folderName: 'landscape',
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
    },
    {
      id: 'portraits',
      folderName: 'portraits',
      title: 'Portraits',
      subtitle: 'Open collection photos →',
      featured: true,
      files: []
    }
  ]
};
