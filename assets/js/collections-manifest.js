/* Manifest for folders & subfolders under assets/img/collections/, assets/img/featured/, and assets/img/scroller/.
   No hardcoded image filenames needed — automatically discovers and loads ALL images in each folder regardless of filename. */
window.COLLECTIONS_MANIFEST = {
  baseFolder: 'assets/img/collections',
  featuredFolder: 'assets/img/featured',
  githubRepo: 'kenneth-tong/ktagged',
  // Branch that GitHub Pages publishes. The site reads its photo list from this branch.
  githubBranch: 'restore-site',
  featuredFiles: [],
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
      files: []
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
