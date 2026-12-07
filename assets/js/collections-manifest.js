/* Manifest for collections, categories, subcategories, and featured photos */
window.COLLECTIONS_MANIFEST = {
  baseFolder: 'assets/img/collections',
  featuredFolder: 'assets/img/featured',
  githubRepo: 'kenneth-tong/ktagged',
  githubBranch: 'main',
  featuredFiles: [
    '1 IMG_9470.jpeg',
    '2 DSC_0562.jpeg'
  ],
  collections: [
    {
      id: 'portraits',
      folderName: 'portraits',
      title: 'Portraits',
      subtitle: 'Open collection photos →',
      featured: true,
      subcollections: [
        { id: 'linkedin-headshots', folderName: 'linkedin-headshots', title: 'LinkedIn Headshots', files: [] },
        { id: 'instagram', folderName: 'instagram', title: 'Instagram', files: [] },
        { id: 'others', folderName: 'others', title: 'Others', files: [] }
      ],
      files: []
    },
    {
      id: 'landscape',
      folderName: 'landscape',
      title: 'Landscape',
      subtitle: 'Open collection photos →',
      featured: true,
      subcollections: [],
      files: []
    },
    {
      id: 'events',
      folderName: 'events',
      title: 'Events',
      subtitle: 'Open collection photos →',
      featured: true,
      subcollections: [],
      files: []
    }
  ]
};
