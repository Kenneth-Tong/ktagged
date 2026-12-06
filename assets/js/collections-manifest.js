/* Manifest for folders & subfolders under assets/img/collections/, assets/img/featured/, and assets/img/scroller/.
   Supports nested sub-collections (e.g. portraits/linkedin-headshots, portraits/instagram, portraits/others)
   as well as automatic GitHub Contents API discovery when hosted on *.github.io (or configured via githubRepo). */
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
      subtitle: 'Open collection & subfolders →',
      featured: true,
      subcollections: [],
      files: []
    },
    {
      id: 'landscape',
      folderName: 'landscape',
      title: 'Landscape',
      subtitle: 'Open collection & subfolders →',
      featured: true,
      subcollections: [],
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
      subtitle: 'Open collection & subfolders →',
      featured: true,
      subcollections: [
        { id: 'linkedin-headshots', folderName: 'linkedin-headshots', title: 'LinkedIn Headshots', files: [] },
        { id: 'instagram', folderName: 'instagram', title: 'Instagram', files: [] },
        { id: 'others', folderName: 'others', title: 'Others', files: [] }
      ],
      files: []
    }
  ]
};
