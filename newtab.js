// Default settings
const DEFAULT_SETTINGS = {
  sections: [
    {
      id: 'default',
      name: '',
      links: []
    }
  ],
  cardSize: 120,
  darkMode: false,
  background: 'gradient-1',
  notes: []
};

// DOM elements
let allSectionsContainer, sizeSlider, sizeValue, darkModeToggle;
let linkModal, modalTitle, linkTitleInput, linkUrlInput, saveLinkBtn, cancelModalBtn;
let sectionModal, sectionModalTitle, sectionNameInput, saveSectionBtn, cancelSectionBtn;
let colorDots;
let exportBtn, importBtn, importFileInput, importModal, importInfo;
let replaceLinksBtn, mergeLinksBtn, cancelImportBtn;
let donateFAB, donateModal, closeDonateBtn;
let confirmDeleteModal, confirmDeleteMessage, confirmDeleteBtn, cancelConfirmDeleteBtn;
let openHistoryBtn, openBookmarksBtn, openExtensionsBtn, openDownloadsBtn;
let notesFAB, notesContainer, minimizedBar;
let currentNotes = [];
let notesSaveTimeout = null;
let activeDragNote = null;
let dragStartX, dragStartY, noteStartLeft, noteStartTop;

// Current edit state
let editLinkIndex = null;
let editSectionId = null;
let currentSections = [];
let pendingDeleteSectionId = null;

// Drag state
let draggedWrapper = null;
let dragClone = null;
let longPressTimer = null;
let isDragging = false;
let hasMoved = false;
let dragStartMouseX = 0;
let dragStartMouseY = 0;
let dragOffsetX = 0;
let dragOffsetY = 0;
let dragOverElement = null;
let activeDropIndicator = null;
let allWrappers = [];
let pendingImportLinks = [];

// Constants
const LONG_PRESS_DURATION = 350;
const DRAG_THRESHOLD = 3;
const FAVICON_CACHE_PREFIX = 'fav_';

// Note colors
const NOTE_COLORS = [
  { name: 'Purple', gradient: 'linear-gradient(135deg, #667eea, #764ba2)' },
  { name: 'Pink', gradient: 'linear-gradient(135deg, #f093fb, #f5576c)' },
  { name: 'Blue', gradient: 'linear-gradient(135deg, #4facfe, #00f2fe)' },
  { name: 'Green', gradient: 'linear-gradient(135deg, #43e97b, #38f9d7)' },
  { name: 'Orange', gradient: 'linear-gradient(135deg, #fa709a, #fee140)' },
  { name: 'Dark', gradient: 'linear-gradient(135deg, #434343, #000000)' }
];

// Animated background classes
const ANIMATED_BG_CLASSES = ['bg-animated-1', 'bg-animated-2', 'bg-animated-3', 'bg-animated-4'];

// ========== Initialization ==========
document.addEventListener('DOMContentLoaded', async () => {
  allSectionsContainer = document.getElementById('allSections');
  sizeSlider = document.getElementById('sizeSlider');
  sizeValue = document.getElementById('sizeValue');
  darkModeToggle = document.getElementById('darkModeToggle');
  linkModal = document.getElementById('linkModal');
  modalTitle = document.getElementById('modalTitle');
  linkTitleInput = document.getElementById('linkTitle');
  linkUrlInput = document.getElementById('linkUrl');
  saveLinkBtn = document.getElementById('saveLink');
  cancelModalBtn = document.getElementById('cancelModal');
  sectionModal = document.getElementById('sectionModal');
  sectionModalTitle = document.getElementById('sectionModalTitle');
  sectionNameInput = document.getElementById('sectionName');
  saveSectionBtn = document.getElementById('saveSection');
  cancelSectionBtn = document.getElementById('cancelSection');
  colorDots = document.querySelectorAll('.color-dot');
  
  exportBtn = document.getElementById('exportBtn');
  importBtn = document.getElementById('importBtn');
  importFileInput = document.getElementById('importFileInput');
  importModal = document.getElementById('importModal');
  importInfo = document.getElementById('importInfo');
  replaceLinksBtn = document.getElementById('replaceLinks');
  mergeLinksBtn = document.getElementById('mergeLinks');
  cancelImportBtn = document.getElementById('cancelImport');
  
  donateFAB = document.getElementById('donateFAB');
  donateModal = document.getElementById('donateModal');
  closeDonateBtn = document.getElementById('closeDonate');

  confirmDeleteModal = document.getElementById('confirmDeleteModal');
  confirmDeleteMessage = document.getElementById('confirmDeleteMessage');
  confirmDeleteBtn = document.getElementById('confirmDeleteBtn');
  cancelConfirmDeleteBtn = document.getElementById('cancelConfirmDelete');

  openHistoryBtn = document.getElementById('openHistory');
  openBookmarksBtn = document.getElementById('openBookmarks');
  openExtensionsBtn = document.getElementById('openExtensions');
  openDownloadsBtn = document.getElementById('openDownloads');

  notesFAB = document.getElementById('notesFAB');
  notesContainer = document.getElementById('notesContainer');
  minimizedBar = document.getElementById('minimizedBar');

  const data = await chrome.storage.local.get(['sections', 'cardSize', 'darkMode', 'background', 'notes']);
  const settings = {
    sections: data.sections || DEFAULT_SETTINGS.sections,
    cardSize: data.cardSize || DEFAULT_SETTINGS.cardSize,
    darkMode: data.darkMode || DEFAULT_SETTINGS.darkMode,
    background: data.background || DEFAULT_SETTINGS.background
  };

  currentSections = JSON.parse(JSON.stringify(settings.sections));
  currentNotes = data.notes || DEFAULT_SETTINGS.notes;

  if (settings.darkMode) {
    document.body.classList.add('dark');
    darkModeToggle.querySelector('.toggle-icon').textContent = '🌙';
  } else {
    darkModeToggle.querySelector('.toggle-icon').textContent = '☀️';
  }

  applyBackground(settings.background, settings.darkMode);
  updateActiveColorDot(settings.background);
  applyCardSize(settings.cardSize);
  sizeSlider.value = settings.cardSize;
  sizeValue.textContent = settings.cardSize + 'px';

  renderAllSections();
  renderAllNotes();
  renderMinimizedBar();

  sizeSlider.addEventListener('input', (e) => {
    const size = parseInt(e.target.value);
    sizeValue.textContent = size + 'px';
    applyCardSize(size);
    chrome.storage.local.set({ cardSize: size });
  });

  darkModeToggle.addEventListener('click', toggleDarkMode);

  colorDots.forEach(dot => {
    dot.addEventListener('click', async () => {
      const bg = dot.dataset.bg;
      const isDark = document.body.classList.contains('dark');
      applyBackground(bg, isDark);
      updateActiveColorDot(bg);
      await chrome.storage.local.set({ background: bg });
    });
  });
  
  saveLinkBtn.addEventListener('click', handleSaveLink);
  cancelModalBtn.addEventListener('click', closeLinkModal);
  linkModal.addEventListener('click', (e) => {
    if (e.target === linkModal) closeLinkModal();
  });

  saveSectionBtn.addEventListener('click', handleSaveSection);
  cancelSectionBtn.addEventListener('click', closeSectionModal);
  sectionModal.addEventListener('click', (e) => {
    if (e.target === sectionModal) closeSectionModal();
  });

  openHistoryBtn.addEventListener('click', () => {
    chrome.tabs.create({ url: 'chrome://history' });
  });

  openBookmarksBtn.addEventListener('click', () => {
    chrome.tabs.create({ url: 'chrome://bookmarks' });
  });

  openExtensionsBtn.addEventListener('click', () => {
    chrome.tabs.create({ url: 'chrome://extensions' });
  });

  openDownloadsBtn.addEventListener('click', () => {
    chrome.tabs.create({ url: 'chrome://downloads' });
  });

  exportBtn.addEventListener('click', exportLinks);
  importBtn.addEventListener('click', () => importFileInput.click());
  importFileInput.addEventListener('change', handleFileSelect);
  
  replaceLinksBtn.addEventListener('click', () => {
    importLinks('replace');
    importModal.classList.add('hidden');
  });
  
  mergeLinksBtn.addEventListener('click', () => {
    importLinks('merge');
    importModal.classList.add('hidden');
  });
  
  cancelImportBtn.addEventListener('click', () => {
    importModal.classList.add('hidden');
    pendingImportLinks = [];
  });
  
  importModal.addEventListener('click', (e) => {
    if (e.target === importModal) {
      importModal.classList.add('hidden');
      pendingImportLinks = [];
    }
  });

  confirmDeleteBtn.addEventListener('click', async () => {
    if (pendingDeleteSectionId) {
      currentSections = currentSections.filter(s => s.id !== pendingDeleteSectionId);
      await saveSections();
      renderAllSections();
      showToast('Section deleted.', 'warning');
      pendingDeleteSectionId = null;
    }
    confirmDeleteModal.classList.add('hidden');
  });

  cancelConfirmDeleteBtn.addEventListener('click', () => {
    confirmDeleteModal.classList.add('hidden');
    pendingDeleteSectionId = null;
  });

  confirmDeleteModal.addEventListener('click', (e) => {
    if (e.target === confirmDeleteModal) {
      confirmDeleteModal.classList.add('hidden');
      pendingDeleteSectionId = null;
    }
  });

  donateFAB.addEventListener('click', () => {
    donateModal.classList.remove('hidden');
  });

  closeDonateBtn.addEventListener('click', () => {
    donateModal.classList.add('hidden');
  });

  donateModal.addEventListener('click', (e) => {
    if (e.target === donateModal) {
      donateModal.classList.add('hidden');
    }
  });

  document.querySelectorAll('.wallet-item').forEach(item => {
    item.addEventListener('click', () => {
      const address = item.dataset.address;
      navigator.clipboard.writeText(address).then(() => {
        const copyBtn = item.querySelector('.copy-btn');
        copyBtn.textContent = '✅';
        copyBtn.classList.add('copied');
        showToast('Address copied to clipboard!', 'success');
        setTimeout(() => {
          copyBtn.textContent = '📋';
          copyBtn.classList.remove('copied');
        }, 2000);
      }).catch(() => {
        showToast('Failed to copy address.', 'error');
      });
    });
  });

  // Notes FAB - ALWAYS create new note
  notesFAB.addEventListener('click', () => {
    createNewNote();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (isDragging) {
        cancelDrag();
      } else {
        closeLinkModal();
        closeSectionModal();
        importModal.classList.add('hidden');
        donateModal.classList.add('hidden');
        confirmDeleteModal.classList.add('hidden');
      }
    }
  });

  document.addEventListener('mousemove', handleGlobalMouseMove);
  document.addEventListener('mouseup', handleGlobalMouseUp);
  document.addEventListener('touchmove', handleGlobalTouchMove, { passive: false });
  document.addEventListener('touchend', handleGlobalTouchEnd);
});

// ========== Background ==========
function applyBackground(bg, isDark) {
  ANIMATED_BG_CLASSES.forEach(cls => document.body.classList.remove(cls));

  const lightGradients = {
    'gradient-1': 'linear-gradient(135deg, #667eea, #764ba2)',
    'gradient-2': 'linear-gradient(135deg, #f093fb, #f5576c)',
    'gradient-3': 'linear-gradient(135deg, #4facfe, #00f2fe)',
    'gradient-4': 'linear-gradient(135deg, #43e97b, #38f9d7)',
    'gradient-5': 'linear-gradient(135deg, #fa709a, #fee140)',
    'gradient-6': 'linear-gradient(135deg, #a18cd1, #fbc2eb)',
    'gradient-7': 'linear-gradient(135deg, #ffecd2, #fcb69f)',
    'gradient-8': 'linear-gradient(135deg, #ff9a9e, #fecfef)',
    'animated-1': 'linear-gradient(135deg, #667eea, #764ba2)',
    'animated-2': 'linear-gradient(135deg, #f093fb, #f5576c)',
    'animated-3': 'linear-gradient(135deg, #4facfe, #00f2fe)',
    'animated-4': 'linear-gradient(135deg, #43e97b, #38f9d7)'
  };

  const darkGradients = {
    'gradient-1': 'linear-gradient(135deg, #1a1a3e, #0d0d2b)',
    'gradient-2': 'linear-gradient(135deg, #2d1b2e, #1a0a1f)',
    'gradient-3': 'linear-gradient(135deg, #0d2b3e, #0a1f2e)',
    'gradient-4': 'linear-gradient(135deg, #0d2e1b, #0a1f1a)',
    'gradient-5': 'linear-gradient(135deg, #2e1b1b, #1f0a0a)',
    'gradient-6': 'linear-gradient(135deg, #1f1a2e, #1a0f2b)',
    'gradient-7': 'linear-gradient(135deg, #2e261b, #1f1a0f)',
    'gradient-8': 'linear-gradient(135deg, #2e1b22, #1f0a18)',
    'animated-1': 'linear-gradient(135deg, #1a1a3e, #0d0d2b)',
    'animated-2': 'linear-gradient(135deg, #2d1b2e, #1a0a1f)',
    'animated-3': 'linear-gradient(135deg, #0d2b3e, #0a1f2e)',
    'animated-4': 'linear-gradient(135deg, #0d2e1b, #0a1f1a)'
  };

  const gradients = isDark ? darkGradients : lightGradients;

  if (bg.startsWith('animated-')) {
    document.body.classList.add('bg-' + bg);
  }
  
  document.body.style.background = gradients[bg];
  
  if (bg.startsWith('animated-')) {
    document.body.style.backgroundSize = '400% 400%';
  } else {
    document.body.style.backgroundSize = 'auto';
  }
}

function updateActiveColorDot(bg) {
  colorDots.forEach(dot => {
    dot.classList.toggle('active', dot.dataset.bg === bg);
  });
}

// ========== Dark Mode ==========
async function toggleDarkMode() {
  const isDark = document.body.classList.toggle('dark');
  const icon = darkModeToggle.querySelector('.toggle-icon');
  icon.textContent = isDark ? '🌙' : '☀️';
  await chrome.storage.local.set({ darkMode: isDark });
  const data = await chrome.storage.local.get(['background']);
  applyBackground(data.background || 'gradient-1', isDark);
}

// ========== Card Size ==========
function applyCardSize(size) {
  document.documentElement.style.setProperty('--card-size', size + 'px');
  document.documentElement.style.setProperty('--gap', Math.max(4, Math.round(size * 0.067)) + 'px');
}

// ========== Render All Sections ==========
function renderAllSections() {
  allSectionsContainer.innerHTML = '';

  currentSections.forEach((section, sectionIndex) => {
    const sectionBlock = document.createElement('div');
    sectionBlock.className = 'section-block';
    sectionBlock.dataset.sectionId = section.id;

    const header = document.createElement('div');
    header.className = 'section-header';

    const titleEl = document.createElement('span');
    titleEl.className = 'section-title';
    titleEl.textContent = section.name || 'Main';
    titleEl.addEventListener('dblclick', () => {
      editSectionTitleInline(titleEl, section.id);
    });
    header.appendChild(titleEl);

    const actions = document.createElement('div');
    actions.className = 'section-actions';

    const addLinkBtn = document.createElement('button');
    addLinkBtn.className = 'section-action-btn';
    addLinkBtn.innerHTML = '+ Add Link';
    addLinkBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      openLinkModal(null, section.id);
    });
    actions.appendChild(addLinkBtn);

    if (sectionIndex > 0) {
      const deleteSectionBtn = document.createElement('button');
      deleteSectionBtn.className = 'section-action-btn delete-section';
      deleteSectionBtn.innerHTML = '🗑️';
      deleteSectionBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        confirmDeleteSection(section.id, section.name);
      });
      actions.appendChild(deleteSectionBtn);
    }

    header.appendChild(actions);
    sectionBlock.appendChild(header);

    const linksGrid = document.createElement('div');
    linksGrid.className = 'section-links';
    linksGrid.dataset.sectionId = section.id;

    section.links.forEach((link, linkIndex) => {
      const wrapper = createLinkWrapper(link, section.id, linkIndex);
      linksGrid.appendChild(wrapper);
    });

    const placeholder = createAddPlaceholder(section.id);
    linksGrid.appendChild(placeholder);

    sectionBlock.appendChild(linksGrid);
    allSectionsContainer.appendChild(sectionBlock);
  });

  const addSectionWrapper = document.createElement('div');
  addSectionWrapper.className = 'add-section-wrapper';
  const addSectionBtn = document.createElement('button');
  addSectionBtn.className = 'add-section-btn';
  addSectionBtn.innerHTML = '+ New Section';
  addSectionBtn.addEventListener('click', openSectionModal);
  addSectionWrapper.appendChild(addSectionBtn);
  allSectionsContainer.appendChild(addSectionWrapper);
}

function getSectionById(sectionId) {
  return currentSections.find(s => s.id === sectionId);
}

// ========== Create Link Wrapper ==========
function createLinkWrapper(link, sectionId, linkIndex) {
  const wrapper = document.createElement('div');
  wrapper.className = 'link-wrapper';
  wrapper.draggable = false;
  wrapper.dataset.sectionId = sectionId;
  wrapper.dataset.linkIndex = linkIndex;

  const card = document.createElement('div');
  card.className = 'link-card';
  
  card.addEventListener('mousedown', (e) => onPointerDown(e, wrapper, sectionId, linkIndex));
  card.addEventListener('touchstart', (e) => onPointerDown(e, wrapper, sectionId, linkIndex), { passive: false });

  card.addEventListener('click', (e) => {
    if (hasMoved || isDragging) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (e.target.closest('.new-tab-btn')) return;
    window.location.href = link.url;
  });

  const newTabLink = document.createElement('a');
  newTabLink.className = 'new-tab-btn';
  newTabLink.innerHTML = '↗';
  newTabLink.title = 'Open in new tab';
  newTabLink.href = link.url;
  newTabLink.target = '_blank';
  newTabLink.rel = 'noopener noreferrer';
  newTabLink.addEventListener('click', (e) => {
    e.stopPropagation();
  });
  card.appendChild(newTabLink);

  const faviconContainer = document.createElement('div');
  faviconContainer.className = 'favicon-container';
  loadFavicon(faviconContainer, link.url);
  card.appendChild(faviconContainer);

  const title = document.createElement('div');
  title.className = 'link-title';
  title.textContent = link.title;
  card.appendChild(title);

  const urlPreview = document.createElement('div');
  urlPreview.className = 'link-url';
  urlPreview.textContent = getDomainFromUrl(link.url);
  card.appendChild(urlPreview);

  const actions = document.createElement('div');
  actions.className = 'link-actions';
  actions.innerHTML = `
    <button class="edit-btn" title="Edit">✏️</button>
    <button class="delete-btn" title="Delete">🗑️</button>
  `;

  actions.addEventListener('mousedown', (e) => {
    e.stopPropagation();
    e.preventDefault();
  });
  
  actions.addEventListener('touchstart', (e) => {
    e.stopPropagation();
    e.preventDefault();
  });

  actions.addEventListener('click', (e) => {
    e.stopPropagation();
    e.preventDefault();
  });

  actions.querySelector('.edit-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    e.preventDefault();
    openLinkModal(linkIndex, sectionId);
  });

  actions.querySelector('.delete-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    e.preventDefault();
    deleteLink(sectionId, linkIndex);
  });

  wrapper.appendChild(card);
  wrapper.appendChild(actions);
  return wrapper;
}

function createAddPlaceholder(sectionId) {
  const wrapper = document.createElement('div');
  wrapper.className = 'link-wrapper';
  wrapper.dataset.isAddButton = 'true';

  const placeholder = document.createElement('div');
  placeholder.className = 'add-link-placeholder';
  placeholder.innerHTML = `
    <div class="plus-icon">+</div>
    <div class="add-text">Add Link</div>
  `;
  
  placeholder.addEventListener('click', (e) => {
    e.stopPropagation();
    openLinkModal(null, sectionId);
  });
  
  placeholder.addEventListener('mousedown', (e) => {
    e.stopPropagation();
    e.preventDefault();
  });
  
  placeholder.addEventListener('touchstart', (e) => {
    e.stopPropagation();
    e.preventDefault();
  });

  wrapper.appendChild(placeholder);
  return wrapper;
}

// ========== Favicon with Caching (Offline Support) ==========
async function getCachedFavicon(domain) {
  const key = FAVICON_CACHE_PREFIX + domain;
  const data = await chrome.storage.local.get([key]);
  return data[key] || null;
}

async function cacheFavicon(domain, base64) {
  const key = FAVICON_CACHE_PREFIX + domain;
  await chrome.storage.local.set({ [key]: base64 });
}

async function loadFavicon(container, url) {
  const domain = getDomainFromUrl(url);
  
  // Check cache first
  const cached = await getCachedFavicon(domain);
  
  if (cached) {
    // Use cached version (works offline!)
    const img = document.createElement('img');
    img.className = 'link-favicon';
    img.src = cached;
    img.draggable = false;
    container.appendChild(img);
    return;
  }
  
  // Not cached - load from Google
  const img = document.createElement('img');
  img.className = 'link-favicon';
  img.src = `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;
  img.draggable = false;
  
  img.onload = async () => {
    try {
      // Convert to base64 and cache it for offline use
      const base64 = await imageToBase64(img);
      await cacheFavicon(domain, base64);
    } catch (err) {
      // If caching fails, no big deal - image is already displayed
    }
  };
  
  img.onerror = () => {
    // If even Google can't load it, show placeholder
    const placeholder = document.createElement('div');
    placeholder.className = 'link-favicon-placeholder';
    placeholder.textContent = domain.charAt(0).toUpperCase();
    if (img.parentNode) {
      img.parentNode.replaceChild(placeholder, img);
    }
  };
  
  container.appendChild(img);
}

function imageToBase64(img) {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 32;
    const ctx = canvas.getContext('2d');
    try {
      ctx.drawImage(img, 0, 0, 32, 32);
      resolve(canvas.toDataURL('image/png'));
    } catch (err) {
      reject(err);
    }
  });
}

function cacheFaviconIfNeeded(url) {
  // Handled automatically by loadFavicon now - keeping for compatibility
}

// ========== Section Management ==========
function openSectionModal() {
  sectionModalTitle.textContent = 'New Section';
  sectionNameInput.value = '';
  sectionModal.classList.remove('hidden');
  sectionNameInput.focus();
}

function closeSectionModal() {
  sectionModal.classList.add('hidden');
  sectionNameInput.value = '';
}

async function handleSaveSection() {
  const name = sectionNameInput.value.trim();
  if (!name) {
    alert('Please enter a section name.');
    return;
  }

  const newSection = {
    id: 'section_' + Date.now(),
    name: name,
    links: []
  };

  currentSections.push(newSection);
  await saveSections();
  renderAllSections();
  closeSectionModal();
  showToast(`Section "${name}" created!`, 'success');
}

function confirmDeleteSection(sectionId, sectionName) {
  pendingDeleteSectionId = sectionId;
  confirmDeleteMessage.textContent = `Are you sure you want to delete "${sectionName || 'Untitled'}"? All links in it will be lost.`;
  confirmDeleteModal.classList.remove('hidden');
}

function editSectionTitleInline(titleEl, sectionId) {
  const section = getSectionById(sectionId);
  if (!section) return;

  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'section-title-input';
  input.value = section.name;
  
  titleEl.replaceWith(input);
  input.focus();
  input.select();

  const saveTitle = async () => {
    const newName = input.value.trim();
    const span = document.createElement('span');
    span.className = 'section-title';
    span.textContent = newName || 'Untitled';
    span.addEventListener('dblclick', () => {
      editSectionTitleInline(span, sectionId);
    });
    input.replaceWith(span);
    
    if (newName && newName !== section.name) {
      section.name = newName;
      await saveSections();
    }
  };

  input.addEventListener('blur', saveTitle);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      input.blur();
    }
  });
}

// ========== Link Modal ==========
function openLinkModal(linkIndex = null, sectionId) {
  editLinkIndex = linkIndex;
  editSectionId = sectionId;
  
  const section = getSectionById(sectionId);
  
  if (linkIndex !== null && section) {
    modalTitle.textContent = 'Edit Link';
    const link = section.links[linkIndex];
    linkTitleInput.value = link.title;
    linkUrlInput.value = link.url;
  } else {
    modalTitle.textContent = 'Add New Link';
    linkTitleInput.value = '';
    linkUrlInput.value = '';
  }

  linkModal.classList.remove('hidden');
  linkTitleInput.focus();
}

function closeLinkModal() {
  linkModal.classList.add('hidden');
  editLinkIndex = null;
  editSectionId = null;
  linkTitleInput.value = '';
  linkUrlInput.value = '';
}

async function handleSaveLink() {
  const title = linkTitleInput.value.trim();
  const url = linkUrlInput.value.trim();

  if (!title || !url) {
    alert('Please fill in both title and URL.');
    return;
  }

  if (!isValidUrl(url)) {
    alert('Please enter a valid URL (e.g., https://example.com)');
    return;
  }

  const section = getSectionById(editSectionId);
  if (!section) return;

  if (editLinkIndex !== null) {
    section.links[editLinkIndex] = { title, url };
  } else {
    section.links.push({ title, url });
  }

  await saveSections();
  renderAllSections();
  closeLinkModal();
}

async function deleteLink(sectionId, linkIndex) {
  const section = getSectionById(sectionId);
  if (!section) return;
  
  section.links.splice(linkIndex, 1);
  await saveSections();
  renderAllSections();
}

async function saveSections() {
  await chrome.storage.local.set({ sections: currentSections });
}

// ========== Multi Sticky Notes System ==========
function createNewNote() {
  const note = {
    id: 'note_' + Date.now(),
    title: 'Note ' + (currentNotes.length + 1),
    content: '',
    colorIndex: currentNotes.length % NOTE_COLORS.length,
    x: 200 + (currentNotes.length * 40),
    y: 200 + (currentNotes.length * 40),
    minimized: false,
    createdAt: new Date().toISOString()
  };
  
  currentNotes.push(note);
  saveNotes();
  renderAllNotes();
  renderMinimizedBar();
  
  setTimeout(() => {
    const textarea = document.querySelector(`[data-note-id="${note.id}"] .notes-sticky-textarea`);
    if (textarea) textarea.focus();
  }, 100);
}

function deleteNote(noteId) {
  currentNotes = currentNotes.filter(n => n.id !== noteId);
  saveNotes();
  renderAllNotes();
  renderMinimizedBar();
  showToast('Note deleted.', 'warning');
}

function toggleNoteMinimize(noteId) {
  const note = currentNotes.find(n => n.id === noteId);
  if (note) {
    note.minimized = !note.minimized;
    saveNotes();
    renderAllNotes();
    renderMinimizedBar();
  }
}

function restoreNote(noteId) {
  const note = currentNotes.find(n => n.id === noteId);
  if (note) {
    note.minimized = false;
    saveNotes();
    renderAllNotes();
    renderMinimizedBar();
  }
}

function changeNoteColor(noteId, colorIndex) {
  const note = currentNotes.find(n => n.id === noteId);
  if (note) {
    note.colorIndex = colorIndex;
    saveNotes();
    const noteEl = document.querySelector(`[data-note-id="${noteId}"]`);
    if (noteEl) {
      const header = noteEl.querySelector('.notes-sticky-header');
      if (header) {
        header.style.background = NOTE_COLORS[colorIndex].gradient;
      }
      const dots = noteEl.querySelectorAll('.notes-color-dot');
      dots.forEach((dot, i) => {
        dot.classList.toggle('active', i === colorIndex);
      });
    }
    renderMinimizedBar();
  }
}

function updateNoteContent(noteId, content) {
  const note = currentNotes.find(n => n.id === noteId);
  if (note) {
    note.content = content;
    clearTimeout(notesSaveTimeout);
    notesSaveTimeout = setTimeout(() => {
      saveNotes();
      updateNoteSaveStatus(noteId, '💾 Saved');
    }, 1000);
  }
}

function updateNoteSaveStatus(noteId, status) {
  const statusEl = document.querySelector(`[data-note-id="${noteId}"] .notes-status`);
  if (statusEl) {
    statusEl.textContent = status;
    statusEl.className = 'notes-status' + (status.includes('Saving') ? ' saving' : '');
  }
}

function updateNotePosition(noteId, x, y) {
  const note = currentNotes.find(n => n.id === noteId);
  if (note) {
    note.x = x;
    note.y = y;
    saveNotes();
  }
}

async function saveNotes() {
  await chrome.storage.local.set({ notes: currentNotes });
}

function renderAllNotes() {
  notesContainer.innerHTML = '';

  currentNotes.forEach(note => {
    if (note.minimized) return;
    
    const noteEl = document.createElement('div');
    noteEl.className = 'notes-sticky';
    noteEl.dataset.noteId = note.id;
    noteEl.style.left = note.x + 'px';
    noteEl.style.top = note.y + 'px';
    noteEl.style.transform = 'none';

    const color = NOTE_COLORS[note.colorIndex];

    const header = document.createElement('div');
    header.className = 'notes-sticky-header';
    header.style.background = color.gradient;

    const colorDotsContainer = document.createElement('div');
    colorDotsContainer.className = 'notes-color-dots';
    
    NOTE_COLORS.forEach((c, i) => {
      const dot = document.createElement('span');
      dot.className = 'notes-color-dot' + (i === note.colorIndex ? ' active' : '');
      dot.style.background = c.gradient;
      dot.title = c.name;
      dot.addEventListener('click', function(e) {
        e.stopPropagation();
        changeNoteColor(note.id, i);
      });
      colorDotsContainer.appendChild(dot);
    });
    header.appendChild(colorDotsContainer);

    const titleSpan = document.createElement('span');
    titleSpan.className = 'notes-sticky-title';
    titleSpan.textContent = '📝 ' + note.title;
    header.appendChild(titleSpan);

    const actionsDiv = document.createElement('div');
    actionsDiv.className = 'notes-sticky-actions';

    const minimizeBtn = document.createElement('button');
    minimizeBtn.className = 'notes-action-btn minimize-btn';
    minimizeBtn.title = 'Minimize';
    minimizeBtn.textContent = '➖';
    minimizeBtn.addEventListener('click', function(e) {
      e.stopPropagation();
      toggleNoteMinimize(note.id);
    });
    actionsDiv.appendChild(minimizeBtn);

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'notes-action-btn delete-note-btn';
    deleteBtn.title = 'Delete note';
    deleteBtn.textContent = '🗑️';
    deleteBtn.addEventListener('click', function(e) {
      e.stopPropagation();
      deleteNote(note.id);
    });
    actionsDiv.appendChild(deleteBtn);

    header.appendChild(actionsDiv);

    header.addEventListener('mousedown', function(e) {
      if (e.target.closest('.notes-action-btn') || e.target.closest('.notes-color-dot')) return;
      startNoteDrag(e, note.id, noteEl);
    });

    header.addEventListener('touchstart', function(e) {
      if (e.target.closest('.notes-action-btn') || e.target.closest('.notes-color-dot')) return;
      startNoteDrag(e, note.id, noteEl);
    });

    noteEl.appendChild(header);

    const textarea = document.createElement('textarea');
    textarea.className = 'notes-sticky-textarea';
    textarea.placeholder = 'Write your notes here...';
    textarea.value = note.content;
    textarea.addEventListener('input', function() {
      updateNoteContent(note.id, textarea.value);
      updateNoteSaveStatus(note.id, '💾 Saving...');
    });
    noteEl.appendChild(textarea);

    const footer = document.createElement('div');
    footer.className = 'notes-sticky-footer';
    
    const status = document.createElement('span');
    status.className = 'notes-status';
    status.textContent = '💾 Saved';
    footer.appendChild(status);
    
    noteEl.appendChild(footer);

    notesContainer.appendChild(noteEl);
  });
}

function renderMinimizedBar() {
  minimizedBar.innerHTML = '';
  
  const minimizedNotes = currentNotes.filter(n => n.minimized);
  
  if (minimizedNotes.length === 0) {
    minimizedBar.classList.add('empty');
    return;
  }
  
  minimizedBar.classList.remove('empty');
  
  minimizedNotes.forEach(note => {
    const color = NOTE_COLORS[note.colorIndex];
    
    const chip = document.createElement('div');
    chip.className = 'minimized-chip';
    chip.style.background = color.gradient;
    chip.title = note.title + ' - Click to restore';
    
    chip.addEventListener('click', function() {
      restoreNote(note.id);
    });
    
    const label = document.createElement('span');
    label.className = 'minimized-chip-label';
    label.textContent = '📝 ' + note.title;
    chip.appendChild(label);
    
    const icon = document.createElement('span');
    icon.className = 'minimized-chip-icon';
    icon.textContent = '+';
    chip.appendChild(icon);
    
    minimizedBar.appendChild(chip);
  });
}

function startNoteDrag(e, noteId, noteEl) {
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  const clientY = e.touches ? e.touches[0].clientY : e.clientY;

  activeDragNote = { id: noteId, el: noteEl };
  
  const rect = noteEl.getBoundingClientRect();
  noteStartLeft = rect.left;
  noteStartTop = rect.top;
  dragStartX = clientX;
  dragStartY = clientY;
  
  noteEl.classList.add('dragging-sticky');
  e.preventDefault();
}

document.addEventListener('mousemove', function(e) {
  if (!activeDragNote) return;
  
  const deltaX = e.clientX - dragStartX;
  const deltaY = e.clientY - dragStartY;
  
  activeDragNote.el.style.left = (noteStartLeft + deltaX) + 'px';
  activeDragNote.el.style.top = (noteStartTop + deltaY) + 'px';
});

document.addEventListener('mouseup', function() {
  if (activeDragNote) {
    const rect = activeDragNote.el.getBoundingClientRect();
    updateNotePosition(activeDragNote.id, rect.left, rect.top);
    activeDragNote.el.classList.remove('dragging-sticky');
    activeDragNote = null;
  }
});

document.addEventListener('touchmove', function(e) {
  if (!activeDragNote) return;
  
  const touch = e.touches[0];
  const deltaX = touch.clientX - dragStartX;
  const deltaY = touch.clientY - dragStartY;
  
  activeDragNote.el.style.left = (noteStartLeft + deltaX) + 'px';
  activeDragNote.el.style.top = (noteStartTop + deltaY) + 'px';
});

document.addEventListener('touchend', function() {
  if (activeDragNote) {
    const rect = activeDragNote.el.getBoundingClientRect();
    updateNotePosition(activeDragNote.id, rect.left, rect.top);
    activeDragNote.el.classList.remove('dragging-sticky');
    activeDragNote = null;
  }
});

// ========== Drag & Drop ==========
function onPointerDown(e, wrapper, sectionId, linkIndex) {
  if (e.target.closest('.link-actions')) return;
  if (e.target.closest('.new-tab-btn')) return;
  if (wrapper.dataset.isAddButton === 'true') return;
  
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  const clientY = e.touches ? e.touches[0].clientY : e.clientY;
  
  draggedWrapper = wrapper;
  dragStartMouseX = clientX;
  dragStartMouseY = clientY;
  hasMoved = false;
  isDragging = false;
  
  const rect = wrapper.getBoundingClientRect();
  dragOffsetX = clientX - rect.left;
  dragOffsetY = clientY - rect.top;
  
  clearLongPressTimer();
  wrapper.classList.add('pressing');
  
  longPressTimer = setTimeout(() => {
    startDrag(wrapper);
  }, LONG_PRESS_DURATION);
}

function startDrag(wrapper) {
  isDragging = true;
  hasMoved = false;
  wrapper.classList.remove('pressing');
  createDragClone(wrapper);
  wrapper.classList.add('dragging');
  document.body.style.cursor = 'grabbing';
  if (navigator.vibrate) navigator.vibrate(8);
}

function createDragClone(wrapper) {
  if (dragClone) dragClone.remove();
  
  const rect = wrapper.getBoundingClientRect();
  dragClone = wrapper.cloneNode(true);
  dragClone.classList.add('drag-clone');
  dragClone.style.position = 'fixed';
  dragClone.style.zIndex = '10000';
  dragClone.style.pointerEvents = 'none';
  dragClone.style.opacity = '0';
  dragClone.style.width = rect.width + 'px';
  dragClone.style.left = rect.left + 'px';
  dragClone.style.top = rect.top + 'px';
  dragClone.style.transition = 'opacity 0.15s ease';
  
  const actionsClone = dragClone.querySelector('.link-actions');
  if (actionsClone) actionsClone.style.display = 'none';
  const newTabClone = dragClone.querySelector('.new-tab-btn');
  if (newTabClone) newTabClone.style.display = 'none';
  
  document.body.appendChild(dragClone);
  requestAnimationFrame(() => { dragClone.style.opacity = '0.92'; });
}

function updateDragClonePosition(clientX, clientY) {
  if (!dragClone) return;
  dragClone.style.left = (clientX - dragOffsetX) + 'px';
  dragClone.style.top = (clientY - dragOffsetY) + 'px';
}

function handleGlobalMouseMove(e) {
  if (activeDragNote) return;
  
  if (!draggedWrapper) return;
  
  const deltaX = Math.abs(e.clientX - dragStartMouseX);
  const deltaY = Math.abs(e.clientY - dragStartMouseY);
  
  if (!isDragging && (deltaX > DRAG_THRESHOLD || deltaY > DRAG_THRESHOLD)) {
    clearLongPressTimer();
    startDrag(draggedWrapper);
  }
  
  if (isDragging) {
    e.preventDefault();
    hasMoved = true;
    updateDragClonePosition(e.clientX, e.clientY);
    checkDropTarget(e.clientX, e.clientY);
  }
}

function handleGlobalTouchMove(e) {
  if (activeDragNote) return;
  if (!draggedWrapper || !isDragging) return;
  e.preventDefault();
  const touch = e.touches[0];
  hasMoved = true;
  updateDragClonePosition(touch.clientX, touch.clientY);
  checkDropTarget(touch.clientX, touch.clientY);
}

function checkDropTarget(clientX, clientY) {
  const sectionId = draggedWrapper.dataset.sectionId;
  const linksGrid = document.querySelector(`.section-links[data-section-id="${sectionId}"]`);
  if (!linksGrid) return;
  
  allWrappers = Array.from(linksGrid.querySelectorAll('.link-wrapper:not([data-is-add-button])'));
  
  let closestWrapper = null;
  let minDistance = Infinity;
  
  allWrappers.forEach(w => {
    if (w === draggedWrapper) return;
    
    const rect = w.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const distance = Math.hypot(clientX - centerX, clientY - centerY);
    
    if (distance < minDistance && distance < 220) {
      minDistance = distance;
      closestWrapper = w;
    }
  });
  
  if (closestWrapper !== dragOverElement) {
    if (dragOverElement) dragOverElement.classList.remove('drag-over');
    dragOverElement = closestWrapper;
    
    removeDropIndicator();
    
    if (closestWrapper) {
      closestWrapper.classList.add('drag-over');
      showDropIndicator(closestWrapper, linksGrid);
    }
  }
}

function showDropIndicator(targetWrapper, linksGrid) {
  const indicator = document.createElement('div');
  indicator.className = 'drop-indicator';
  indicator.style.display = 'block';
  linksGrid.insertBefore(indicator, targetWrapper);
  activeDropIndicator = indicator;
}

function removeDropIndicator() {
  if (activeDropIndicator) {
    activeDropIndicator.remove();
    activeDropIndicator = null;
  }
}

function hideAllDropIndicators() {
  removeDropIndicator();
  document.querySelectorAll('.drop-indicator').forEach(ind => ind.remove());
}

function handleGlobalMouseUp(e) {
  handlePointerUp();
}

function handleGlobalTouchEnd(e) {
  handlePointerUp();
}

async function handlePointerUp() {
  clearLongPressTimer();
  if (!draggedWrapper) return;
  
  const wasDragging = isDragging;
  const didMove = hasMoved;
  
  draggedWrapper.classList.remove('pressing');
  
  if (wasDragging && didMove && dragOverElement) {
    await performReorder();
  }
  
  cleanupDrag();
  document.body.style.cursor = '';
}

async function performReorder() {
  const sectionId = draggedWrapper.dataset.sectionId;
  const fromIndex = parseInt(draggedWrapper.dataset.linkIndex);
  const linksGrid = document.querySelector(`.section-links[data-section-id="${sectionId}"]`);
  
  if (!linksGrid) return;
  
  const currentWrappers = Array.from(
    linksGrid.querySelectorAll('.link-wrapper:not([data-is-add-button])')
  );
  
  const toIndex = currentWrappers.indexOf(dragOverElement);
  
  const section = getSectionById(sectionId);
  if (!section) return;
  
  if (fromIndex !== toIndex && toIndex >= 0 && toIndex < section.links.length && fromIndex >= 0 && fromIndex < section.links.length) {
    const [movedItem] = section.links.splice(fromIndex, 1);
    section.links.splice(toIndex, 0, movedItem);
    await saveSections();
    renderAllSections();
  }
}

function cancelDrag() {
  clearLongPressTimer();
  if (draggedWrapper) draggedWrapper.classList.remove('pressing', 'dragging');
  cleanupDrag();
  document.body.style.cursor = '';
}

function cleanupDrag() {
  clearLongPressTimer();
  if (dragClone) {
    dragClone.style.opacity = '0';
    dragClone.style.transition = 'opacity 0.2s ease';
    setTimeout(() => { if (dragClone) { dragClone.remove(); dragClone = null; } }, 200);
  }
  if (draggedWrapper) draggedWrapper.classList.remove('pressing', 'dragging');
  document.querySelectorAll('.link-wrapper').forEach(w => w.classList.remove('drag-over'));
  hideAllDropIndicators();
  isDragging = false;
  hasMoved = false;
  draggedWrapper = null;
  dragOverElement = null;
}

function clearLongPressTimer() {
  if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null; }
}

// ========== Helpers ==========
function getDomainFromUrl(url) {
  try {
    const urlObj = new URL(url);
    return urlObj.hostname.replace('www.', '');
  } catch {
    return url;
  }
}

function isValidUrl(string) {
  try { new URL(string); return true; } catch { return false; }
}

// ========== Export / Import ==========
function exportLinks() {
  const allLinks = [];
  currentSections.forEach(section => {
    allLinks.push(...section.links);
  });

  if (allLinks.length === 0) {
    showToast('No links to export!', 'warning');
    return;
  }

  const exportData = {
    version: '2.0',
    exportedAt: new Date().toISOString(),
    sections: currentSections
  };

  const jsonStr = JSON.stringify(exportData, null, 2);
  const blob = new Blob([jsonStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = `newtab-links-${new Date().toISOString().split('T')[0]}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  showToast(`${allLinks.length} link(s) exported!`, 'success');
}

function handleFileSelect(e) {
  const file = e.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (event) => {
    try {
      const data = JSON.parse(event.target.result);
      
      let sections = [];
      if (data.sections && Array.isArray(data.sections)) {
        sections = data.sections;
      } else if (data.links && Array.isArray(data.links)) {
        sections = [{ id: 'default', name: '', links: data.links }];
      } else {
        throw new Error('Invalid format');
      }

      sections = sections.filter(s => s.links && Array.isArray(s.links)).map(s => ({
        id: s.id || 'section_' + Date.now() + Math.random(),
        name: s.name || '',
        links: s.links.filter(l => l && l.title && l.url && isValidUrl(l.url)).map(l => ({
          title: l.title.trim(),
          url: l.url.trim()
        }))
      }));

      const totalLinks = sections.reduce((sum, s) => sum + s.links.length, 0);
      if (totalLinks === 0) {
        showToast('No valid links found in file!', 'error');
        return;
      }

      pendingImportLinks = sections;
      importInfo.textContent = `Found ${sections.length} section(s) with ${totalLinks} link(s).\n\nChoose how to import:`;
      importModal.classList.remove('hidden');

    } catch (err) {
      showToast('Invalid file format.', 'error');
    }
  };

  reader.readAsText(file);
  e.target.value = '';
}

async function importLinks(mode) {
  if (pendingImportLinks.length === 0) return;

  if (mode === 'replace') {
    currentSections = JSON.parse(JSON.stringify(pendingImportLinks));
  } else if (mode === 'merge') {
    pendingImportLinks.forEach(importedSection => {
      const existingSection = currentSections.find(s => s.name === importedSection.name && s.name !== '');
      if (existingSection) {
        const existingUrls = new Set(existingSection.links.map(l => l.url));
        const newLinks = importedSection.links.filter(l => !existingUrls.has(l.url));
        existingSection.links.push(...newLinks);
      } else {
        currentSections.push(JSON.parse(JSON.stringify(importedSection)));
      }
    });
  }

  await saveSections();
  renderAllSections();
  
  const totalLinks = currentSections.reduce((sum, s) => sum + s.links.length, 0);
  showToast(`Import complete! ${currentSections.length} section(s), ${totalLinks} link(s).`, 'success');
  pendingImportLinks = [];
}

// ========== Toast ==========
function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  const icons = {
    success: '✅',
    error: '❌',
    warning: '⚠️'
  };
  
  toast.innerHTML = `
    <span class="toast-icon">${icons[type] || 'ℹ️'}</span>
    <span class="toast-message">${message}</span>
  `;
  
  container.appendChild(toast);
  
  setTimeout(() => {
    if (toast.parentNode) {
      toast.remove();
    }
  }, 3000);
}