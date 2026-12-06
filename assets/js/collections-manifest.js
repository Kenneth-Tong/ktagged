/* Manifest for folders & subfolders under assets/img/collections/, assets/img/featured/, and assets/img/scroller/.
   Any top-level folder inside assets/img/collections/ becomes a collection, and any subfolder inside it
   becomes a sub-collection automatically (via GitHub Contents API when hosted on *.github.io, local index,
   or folder import). You can leave `collections` empty or list optional overrides/files here. */
window.COLLECTIONS_MANIFEST = {
  baseFolder: 'assets/img/collections',
  featuredFolder: 'assets/img/featured',
  githubRepo: '',
  githubBranch: 'main',
  featuredFiles: [
    '1 IMG_9470.jpeg',
    '2 DSC_0562.jpeg'
  ],
  collections: []
};
