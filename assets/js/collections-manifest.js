/* Manifest for collections, categories, subcategories, and featured photos */
window.COLLECTIONS_MANIFEST = {
  baseFolder: 'assets/img/collections',
  featuredFolder: 'assets/img/featured',
  githubRepo: '',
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
      subtitle: 'Explore collection & subcategories →',
      featured: true,
      subcollections: [
        { id: 'instagram', folderName: 'instagram', title: 'Instagram', files: [] },
        { id: 'linkedin-headshots', folderName: 'linkedin-headshots', title: 'LinkedIn Headshots', files: [] },
        { id: 'others', folderName: 'others', title: 'Others', files: [] }
      ],
      files: []
    },
    {
      id: 'landscape',
      folderName: 'landscape',
      title: 'Landscape',
      subtitle: 'Explore collection & subcategories →',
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
      id: 'events',
      folderName: 'events',
      title: 'Events',
      subtitle: 'Explore collection & subcategories →',
      featured: true,
      subcollections: [],
      files: []
    }
  ]
};
