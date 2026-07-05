/**
 * Aetheria Blog Platform - Client JS
 * Handles SPA Routing, State, API Interactions, and View Rendering.
 */

// ==========================================================================
// STATE MANAGEMENT
// ==========================================================================
const state = {
  user: JSON.parse(localStorage.getItem('user')) || null,
  currentRoute: '',
  routeParams: {},
  postsCache: [],
  currentPageNum: 1,
  currentSearchQuery: '',
};

// ==========================================================================
// TOAST NOTIFICATIONS
// ==========================================================================
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type} glass`;
  
  let icon = 'fa-circle-info';
  if (type === 'success') icon = 'fa-circle-check';
  if (type === 'error') icon = 'fa-circle-exclamation';

  toast.innerHTML = `
    <i class="fa-solid ${icon}"></i>
    <span class="toast-message">${message}</span>
  `;

  container.appendChild(toast);
  
  // Trigger animation
  setTimeout(() => toast.classList.add('show'), 50);

  // Remove toast after 4 seconds
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// ==========================================================================
// API CLIENT UTILITY
// ==========================================================================
const api = {
  async request(url, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (state.user && state.user.token) {
      headers['Authorization'] = `Bearer ${state.user.token}`;
    }

    const config = {
      ...options,
      headers,
    };

    try {
      const response = await fetch(url, config);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Something went wrong');
      }

      return data;
    } catch (error) {
      console.error('API Error:', error);
      showToast(error.message, 'error');
      throw error;
    }
  },

  get(url) {
    return this.request(url, { method: 'GET' });
  },

  post(url, body) {
    return this.request(url, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  },

  put(url, body) {
    return this.request(url, {
      method: 'PUT',
      body: JSON.stringify(body),
    });
  },

  delete(url) {
    return this.request(url, { method: 'DELETE' });
  },
};

// ==========================================================================
// HEADER NAVIGATION RENDERING
// ==========================================================================
function updateNav() {
  const mainNav = document.getElementById('mainNav');
  const navToggle = document.getElementById('navToggle');

  // Toggle navigation on mobile
  if (navToggle && mainNav) {
    // Remove existing event listeners to avoid duplicates
    const newNavToggle = navToggle.cloneNode(true);
    navToggle.parentNode.replaceChild(newNavToggle, navToggle);

    newNavToggle.addEventListener('click', () => {
      mainNav.classList.toggle('open');
    });
  }

  // Close nav on link click (mobile)
  const links = document.querySelectorAll('.nav-link');
  links.forEach(link => {
    link.addEventListener('click', () => {
      if (mainNav) mainNav.classList.remove('open');
    });
  });

  // Display auth/guest specific navigation links
  if (state.user) {
    document.querySelectorAll('.auth-only').forEach(el => el.style.display = 'block');
    document.querySelectorAll('.guest-only').forEach(el => el.style.display = 'none');
  } else {
    document.querySelectorAll('.auth-only').forEach(el => el.style.display = 'none');
    document.querySelectorAll('.guest-only').forEach(el => el.style.display = 'block');
  }

  // Active state styling
  document.querySelectorAll('.nav-link').forEach(link => {
    link.classList.remove('active');
    const href = link.getAttribute('href');
    if (href === `#${state.currentRoute}`) {
      link.classList.add('active');
    }
  });
}

// ==========================================================================
// SPA ROUTER
// ==========================================================================
function router() {
  const hash = window.location.hash || '#home';
  state.routeParams = {};
  
  if (hash === '#home') {
    state.currentRoute = 'home';
    renderHome();
  } else if (hash === '#login') {
    state.currentRoute = 'login';
    renderLogin();
  } else if (hash === '#register') {
    state.currentRoute = 'register';
    renderRegister();
  } else if (hash === '#create') {
    // Protected Route
    if (!state.user) {
      showToast('Please log in to write a post', 'warning');
      window.location.hash = '#login';
      return;
    }
    state.currentRoute = 'create';
    renderCreatePost();
  } else if (hash === '#profile') {
    // Protected Route
    if (!state.user) {
      showToast('Please log in to view profile', 'warning');
      window.location.hash = '#login';
      return;
    }
    state.currentRoute = 'profile';
    renderProfile();
  } else if (hash === '#logout') {
    logoutUser();
  } else if (hash.startsWith('#post/')) {
    state.currentRoute = 'post';
    state.routeParams.id = hash.split('/')[1];
    renderPostDetails(state.routeParams.id);
  } else if (hash.startsWith('#edit/')) {
    // Protected Route
    if (!state.user) {
      showToast('Please log in to edit post', 'warning');
      window.location.hash = '#login';
      return;
    }
    state.currentRoute = 'edit';
    state.routeParams.id = hash.split('/')[1];
    renderEditPost(state.routeParams.id);
  } else {
    // Default fallback
    state.currentRoute = 'home';
    window.location.hash = '#home';
  }

  updateNav();
}

window.addEventListener('hashchange', router);
window.addEventListener('DOMContentLoaded', router);

// ==========================================================================
// AUTHENTICATION LOGIC
// ==========================================================================
async function registerUser(name, email, password) {
  try {
    const data = await api.post('/api/auth/register', { name, email, password });
    state.user = data;
    localStorage.setItem('user', JSON.stringify(data));
    showToast(`Welcome to Aetheria, ${data.name}!`, 'success');
    window.location.hash = '#home';
  } catch (error) {
    // Toast is handled in API utility
  }
}

async function loginUser(email, password) {
  try {
    const data = await api.post('/api/auth/login', { email, password });
    state.user = data;
    localStorage.setItem('user', JSON.stringify(data));
    showToast(`Welcome back, ${data.name}!`, 'success');
    window.location.hash = '#home';
  } catch (error) {
    // Toast is handled in API utility
  }
}

function logoutUser() {
  state.user = null;
  localStorage.removeItem('user');
  showToast('Logged out successfully', 'info');
  window.location.hash = '#home';
}

// ==========================================================================
// VIEW RENDERING FUNCTIONS
// ==========================================================================

const appContent = document.getElementById('app-content');

function showLoading() {
  appContent.innerHTML = `
    <div class="loader-wrapper">
      <div class="premium-loader"></div>
    </div>
  `;
}

// Helper to format dates cleanly
function formatDate(dateString) {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

// --- VIEW: HOME (POSTS LIST) ---
async function renderHome() {
  showLoading();
  try {
    const searchParam = state.currentSearchQuery ? `&search=${encodeURIComponent(state.currentSearchQuery)}` : '';
    const data = await api.get(`/api/posts?page=${state.currentPageNum}&limit=6${searchParam}`);
    
    let html = `
      <section class="container hero-section">
        <h1 class="hero-title">Discover Creative Stories</h1>
        <p class="hero-subtitle">Step into a realm of immersive ideas, technology articles, and meaningful discussions.</p>
        
        <!-- Search Form -->
        <div class="search-filter-bar glass">
          <div class="search-input-wrapper">
            <i class="fa-solid fa-magnifying-glass"></i>
            <input type="text" id="searchInput" class="search-input" placeholder="Search posts by title or content..." value="${state.currentSearchQuery}">
          </div>
          <button id="searchBtn" class="btn-search"><i class="fa-solid fa-magnifying-glass"></i> Search</button>
        </div>
      </section>

      <section class="container">
    `;

    if (data.posts.length === 0) {
      html += `
        <div class="no-posts-placeholder glass">
          <i class="fa-regular fa-folder-open"></i>
          <h3>No Posts Found</h3>
          <p>${state.currentSearchQuery ? 'No posts match your search query. Try typing something else.' : 'No posts have been published yet. Be the first to write!'}</p>
          ${state.user ? '<a href="#create" class="btn-register" style="display:inline-block; margin-top:15px;">Create Post</a>' : ''}
        </div>
      `;
    } else {
      html += `<div class="posts-grid">`;
      
      data.posts.forEach(post => {
        const excerpt = post.content.length > 150 ? post.content.substring(0, 150) + '...' : post.content;
        const authorName = post.author ? post.author.name : 'Unknown Author';
        const likesCount = post.likes ? post.likes.length : 0;
        
        html += `
          <article class="post-card glass">
            <div class="post-card-body">
              <div class="post-meta">
                <span class="author-name"><i class="fa-solid fa-user"></i> ${authorName}</span>
                <span class="post-date"><i class="fa-solid fa-calendar"></i> ${formatDate(post.createdAt)}</span>
              </div>
              <h2 class="post-card-title"><a href="#post/${post._id}">${escapeHTML(post.title)}</a></h2>
              <p class="post-card-excerpt">${escapeHTML(excerpt)}</p>
              <div class="post-card-footer">
                <a href="#post/${post._id}" class="read-more-link">Read Full Post <i class="fa-solid fa-arrow-right-long"></i></a>
                <span class="likes-badge"><i class="fa-solid fa-heart"></i> ${likesCount}</span>
              </div>
            </div>
          </article>
        `;
      });
      
      html += `</div>`;

      // Pagination UI
      if (data.pages > 1) {
        html += `<div class="pagination">`;
        
        // Prev button
        html += `
          <button class="page-btn" id="prevPageBtn" ${data.page === 1 ? 'disabled' : ''}>
            <i class="fa-solid fa-chevron-left"></i>
          </button>
        `;
        
        // Page numbers
        for (let i = 1; i <= data.pages; i++) {
          html += `
            <button class="page-btn ${data.page === i ? 'active' : ''} page-num-btn" data-page="${i}">
              ${i}
            </button>
          `;
        }
        
        // Next button
        html += `
          <button class="page-btn" id="nextPageBtn" ${data.page === data.pages ? 'disabled' : ''}>
            <i class="fa-solid fa-chevron-right"></i>
          </button>
        `;
        
        html += `</div>`;
      }
    }

    html += `</section>`;
    appContent.innerHTML = html;

    // Attach Search Handlers
    const searchInput = document.getElementById('searchInput');
    const searchBtn = document.getElementById('searchBtn');

    const handleSearchSubmit = () => {
      state.currentSearchQuery = searchInput.value.trim();
      state.currentPageNum = 1; // Reset to page 1
      renderHome();
    };

    searchBtn.addEventListener('click', handleSearchSubmit);
    searchInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') handleSearchSubmit();
    });

    // Attach Pagination Handlers
    const prevPageBtn = document.getElementById('prevPageBtn');
    const nextPageBtn = document.getElementById('nextPageBtn');
    const pageNumBtns = document.querySelectorAll('.page-num-btn');

    if (prevPageBtn) {
      prevPageBtn.addEventListener('click', () => {
        state.currentPageNum--;
        renderHome();
      });
    }

    if (nextPageBtn) {
      nextPageBtn.addEventListener('click', () => {
        state.currentPageNum++;
        renderHome();
      });
    }

    pageNumBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        state.currentPageNum = parseInt(btn.dataset.page, 10);
        renderHome();
      });
    });

  } catch (error) {
    appContent.innerHTML = `
      <div class="container" style="text-align:center; padding: 100px 0;">
        <i class="fa-solid fa-circle-exclamation" style="font-size: 3rem; color: var(--danger); margin-bottom: 20px;"></i>
        <h2>Failed to Load Posts</h2>
        <p style="color: var(--text-secondary); margin-top: 10px;">Please check your server and MongoDB database connection.</p>
        <button onclick="renderHome()" class="btn-register" style="margin-top: 20px; display: inline-block;">Try Again</button>
      </div>
    `;
  }
}

// --- VIEW: POST DETAILS ---
async function renderPostDetails(postId) {
  showLoading();
  try {
    const data = await api.get(`/api/posts/${postId}`);
    const post = data.post;
    const comments = data.comments;
    const authorName = post.author ? post.author.name : 'Unknown Author';
    const isPostAuthor = state.user && post.author && (state.user._id === post.author._id);
    const hasLiked = state.user && post.likes.includes(state.user._id);

    let html = `
      <div class="container post-details-container">
        <a href="#home" class="post-back-btn"><i class="fa-solid fa-arrow-left"></i> Back to Feed</a>
        
        <header class="post-full-header">
          <h1 class="post-full-title">${escapeHTML(post.title)}</h1>
          
          <div class="post-full-meta">
            <span class="author-info"><i class="fa-solid fa-user-circle"></i> Written by <strong>${authorName}</strong></span>
            <span><i class="fa-solid fa-calendar-day"></i> ${formatDate(post.createdAt)}</span>
            
            ${isPostAuthor ? `
              <div class="post-actions">
                <a href="#edit/${post._id}" class="action-btn btn-edit"><i class="fa-solid fa-pen"></i> Edit</a>
                <button id="deletePostBtn" class="action-btn btn-delete"><i class="fa-solid fa-trash"></i> Delete</button>
              </div>
            ` : ''}
          </div>
        </header>

        <article class="post-full-content">
          ${escapeHTML(post.content)}
        </article>

        <!-- Engagement (Likes) Section -->
        <section class="post-engagement">
          <button id="likeBtn" class="btn-like ${hasLiked ? 'liked' : ''}">
            <i class="fa-solid fa-heart"></i>
            <span id="likeText">${hasLiked ? 'Liked' : 'Like'}</span>
          </button>
          <span class="likes-count" id="likesCounter"><strong>${post.likes.length}</strong> ${post.likes.length === 1 ? 'like' : 'likes'}</span>
        </section>

        <!-- Comments Section -->
        <section class="comments-section">
          <h3><i class="fa-solid fa-comments"></i> Discussions (<span id="commentsCount">${comments.length}</span>)</h3>
          
          <!-- Comment Form -->
          <div class="comment-form-container">
            ${state.user ? `
              <form id="commentForm">
                <textarea id="commentContent" class="comment-textarea" placeholder="Add to the discussion... Share your thoughts!" required></textarea>
                <button type="submit" class="btn-submit-comment"><i class="fa-solid fa-paper-plane"></i> Post Comment</button>
              </form>
            ` : `
              <div class="comment-login-prompt glass">
                <p>Want to join the discussion? <a href="#login">Log in</a> or <a href="#register">register</a> to share your comment.</p>
              </div>
            `}
          </div>

          <!-- Comments List -->
          <div class="comments-list" id="commentsList">
    `;

    if (comments.length === 0) {
      html += `
        <p class="no-comments-msg" style="color: var(--text-secondary); text-align: center; padding: 20px 0;">No comments yet. Start the conversation!</p>
      `;
    } else {
      comments.forEach(comment => {
        const commentAuthor = comment.author ? comment.author.name : 'Anonymous';
        const isCommentAuthor = state.user && comment.author && (state.user._id === comment.author._id);
        
        html += `
          <div class="comment-item glass" id="comment-${comment._id}">
            <div class="comment-header">
              <div class="comment-author-info">
                <span class="comment-author-name">${commentAuthor}</span>
                <span class="comment-date">${formatDate(comment.createdAt)}</span>
              </div>
              ${isCommentAuthor ? `
                <button class="btn-delete-comment" data-comment-id="${comment._id}"><i class="fa-solid fa-trash-can"></i> Delete</button>
              ` : ''}
            </div>
            <div class="comment-content">
              ${escapeHTML(comment.content)}
            </div>
          </div>
        `;
      });
    }

    html += `
          </div>
        </section>
      </div>
    `;

    appContent.innerHTML = html;

    // Attach Like Handler
    const likeBtn = document.getElementById('likeBtn');
    if (likeBtn) {
      likeBtn.addEventListener('click', async () => {
        if (!state.user) {
          showToast('Please log in to like posts', 'warning');
          window.location.hash = '#login';
          return;
        }

        try {
          const resData = await api.post(`/api/posts/${post._id}/like`);
          const liked = resData.liked;
          const count = resData.likes.length;

          // Toggle classes & UI details
          if (liked) {
            likeBtn.classList.add('liked');
            document.getElementById('likeText').innerText = 'Liked';
          } else {
            likeBtn.classList.remove('liked');
            document.getElementById('likeText').innerText = 'Like';
          }
          document.getElementById('likesCounter').innerHTML = `<strong>${count}</strong> ${count === 1 ? 'like' : 'likes'}`;
        } catch (error) {
          // Handled
        }
      });
    }

    // Attach Post Delete Handler
    const deletePostBtn = document.getElementById('deletePostBtn');
    if (deletePostBtn) {
      deletePostBtn.addEventListener('click', async () => {
        if (confirm('Are you absolutely sure you want to delete this post? This cannot be undone.')) {
          try {
            await api.delete(`/api/posts/${post._id}`);
            showToast('Post deleted successfully', 'success');
            window.location.hash = '#home';
          } catch (error) {
            // Handled
          }
        }
      });
    }

    // Attach Comment Form Handler
    const commentForm = document.getElementById('commentForm');
    if (commentForm) {
      commentForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const contentInput = document.getElementById('commentContent');
        const content = contentInput.value.trim();

        if (!content) return;

        try {
          const newComment = await api.post(`/api/posts/${post._id}/comments`, { content });
          contentInput.value = '';
          showToast('Comment posted successfully', 'success');
          
          // Re-render post details to display comments accurately
          renderPostDetails(postId);
        } catch (error) {
          // Handled
        }
      });
    }

    // Attach Comment Delete Handlers
    const deleteCommentBtns = document.querySelectorAll('.btn-delete-comment');
    deleteCommentBtns.forEach(btn => {
      btn.addEventListener('click', async () => {
        const commentId = btn.dataset.commentId;
        if (confirm('Are you sure you want to delete this comment?')) {
          try {
            await api.delete(`/api/comments/${commentId}`);
            showToast('Comment deleted', 'success');
            
            // Remove from UI dynamically
            const commentEl = document.getElementById(`comment-${commentId}`);
            if (commentEl) commentEl.remove();
            
            // Update comments counter
            const counterEl = document.getElementById('commentsCount');
            if (counterEl) {
              const currentVal = parseInt(counterEl.innerText, 10);
              counterEl.innerText = Math.max(0, currentVal - 1);
            }
          } catch (error) {
            // Handled
          }
        }
      });
    });

  } catch (error) {
    appContent.innerHTML = `
      <div class="container" style="text-align:center; padding: 100px 0;">
        <i class="fa-solid fa-circle-exclamation" style="font-size: 3rem; color: var(--danger); margin-bottom: 20px;"></i>
        <h2>Failed to Load Post Details</h2>
        <p style="color: var(--text-secondary); margin-top: 10px;">Post not found or network connection lost.</p>
        <a href="#home" class="btn-register" style="margin-top: 20px; display: inline-block;">Back to Feed</a>
      </div>
    `;
  }
}

// --- VIEW: LOGIN ---
function renderLogin() {
  appContent.innerHTML = `
    <div class="container">
      <div class="form-card glass">
        <header class="form-header">
          <h2>Welcome Back</h2>
          <p>Login to start writing and engaging with stories</p>
        </header>

        <form id="loginForm">
          <div class="form-group">
            <label class="form-label" for="loginEmail">Email Address</label>
            <div class="input-container">
              <input type="email" id="loginEmail" class="form-input" placeholder="name@example.com" required>
              <i class="fa-solid fa-envelope"></i>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="loginPassword">Password</label>
            <div class="input-container">
              <input type="password" id="loginPassword" class="form-input" placeholder="••••••••" required>
              <i class="fa-solid fa-lock"></i>
            </div>
          </div>

          <button type="submit" class="btn-form-submit">Log In</button>
        </form>

        <footer class="form-footer">
          <p>Don't have an account? <a href="#register">Sign up now</a></p>
        </footer>
      </div>
    </div>
  `;

  const loginForm = document.getElementById('loginForm');
  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;

    if (!email || !password) return;
    loginUser(email, password);
  });
}

// --- VIEW: REGISTER ---
function renderRegister() {
  appContent.innerHTML = `
    <div class="container">
      <div class="form-card glass">
        <header class="form-header">
          <h2>Create Account</h2>
          <p>Join our community of creative writers today</p>
        </header>

        <form id="registerForm">
          <div class="form-group">
            <label class="form-label" for="regName">Full Name</label>
            <div class="input-container">
              <input type="text" id="regName" class="form-input" placeholder="John Doe" required>
              <i class="fa-solid fa-user"></i>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="regEmail">Email Address</label>
            <div class="input-container">
              <input type="email" id="regEmail" class="form-input" placeholder="name@example.com" required>
              <i class="fa-solid fa-envelope"></i>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="regPassword">Password</label>
            <div class="input-container">
              <input type="password" id="regPassword" class="form-input" placeholder="Minimum 6 characters" minlength="6" required>
              <i class="fa-solid fa-lock"></i>
            </div>
          </div>

          <button type="submit" class="btn-form-submit">Get Started</button>
        </form>

        <footer class="form-footer">
          <p>Already have an account? <a href="#login">Login instead</a></p>
        </footer>
      </div>
    </div>
  `;

  const registerForm = document.getElementById('registerForm');
  registerForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('regName').value.trim();
    const email = document.getElementById('regEmail').value.trim();
    const password = document.getElementById('regPassword').value;

    if (!name || !email || !password) return;
    registerUser(name, email, password);
  });
}

// --- VIEW: CREATE POST ---
function renderCreatePost() {
  appContent.innerHTML = `
    <div class="container editor-container">
      <div class="editor-card glass">
        <header class="editor-header">
          <h2>Write New Post</h2>
        </header>

        <form id="createPostForm">
          <div class="form-group">
            <label class="form-label" for="postTitle">Blog Post Title</label>
            <input type="text" id="postTitle" class="form-input" placeholder="Enter an eye-catching title..." required style="padding-left: 16px;">
          </div>

          <div class="form-group">
            <label class="form-label" for="postContent">Content</label>
            <textarea id="postContent" class="comment-textarea editor-textarea" placeholder="Start writing your thoughts here..." required></textarea>
          </div>

          <div style="display:flex; gap:16px; justify-content:flex-end; margin-top:20px;">
            <a href="#home" class="action-btn" style="padding:12px 24px; border-radius:30px;"><i class="fa-solid fa-circle-xmark"></i> Cancel</a>
            <button type="submit" class="btn-submit-comment" style="padding:12px 30px;"><i class="fa-solid fa-upload"></i> Publish</button>
          </div>
        </form>
      </div>
    </div>
  `;

  const createPostForm = document.getElementById('createPostForm');
  createPostForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = document.getElementById('postTitle').value.trim();
    const content = document.getElementById('postContent').value.trim();

    if (!title || !content) return;

    try {
      const data = await api.post('/api/posts', { title, content });
      showToast('Post published successfully!', 'success');
      window.location.hash = `#post/${data._id}`;
    } catch (error) {
      // Handled
    }
  });
}

// --- VIEW: EDIT POST ---
async function renderEditPost(postId) {
  showLoading();
  try {
    const data = await api.get(`/api/posts/${postId}`);
    const post = data.post;

    // Check auth
    if (!state.user || post.author._id !== state.user._id) {
      showToast('You are not authorized to edit this post', 'error');
      window.location.hash = '#home';
      return;
    }

    appContent.innerHTML = `
      <div class="container editor-container">
        <div class="editor-card glass">
          <header class="editor-header">
            <h2>Edit Blog Post</h2>
          </header>

          <form id="editPostForm">
            <div class="form-group">
              <label class="form-label" for="postTitle">Blog Post Title</label>
              <input type="text" id="postTitle" class="form-input" placeholder="Enter title" value="${escapeHTML(post.title)}" required style="padding-left: 16px;">
            </div>

            <div class="form-group">
              <label class="form-label" for="postContent">Content</label>
              <textarea id="postContent" class="comment-textarea editor-textarea" placeholder="Start writing..." required>${escapeHTML(post.content)}</textarea>
            </div>

            <div style="display:flex; gap:16px; justify-content:flex-end; margin-top:20px;">
              <a href="#post/${post._id}" class="action-btn" style="padding:12px 24px; border-radius:30px;"><i class="fa-solid fa-circle-xmark"></i> Cancel</a>
              <button type="submit" class="btn-submit-comment" style="padding:12px 30px;"><i class="fa-solid fa-floppy-disk"></i> Save Changes</button>
            </div>
          </form>
        </div>
      </div>
    `;

    const editPostForm = document.getElementById('editPostForm');
    editPostForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const title = document.getElementById('postTitle').value.trim();
      const content = document.getElementById('postContent').value.trim();

      if (!title || !content) return;

      try {
        await api.put(`/api/posts/${postId}`, { title, content });
        showToast('Changes saved successfully!', 'success');
        window.location.hash = `#post/${postId}`;
      } catch (error) {
        // Handled
      }
    });

  } catch (error) {
    appContent.innerHTML = `
      <div class="container" style="text-align:center; padding: 100px 0;">
        <i class="fa-solid fa-circle-exclamation" style="font-size: 3rem; color: var(--danger); margin-bottom: 20px;"></i>
        <h2>Failed to Load Post Editor</h2>
        <a href="#home" class="btn-register" style="margin-top: 20px; display: inline-block;">Back to Feed</a>
      </div>
    `;
  }
}

// --- VIEW: PROFILE ---
async function renderProfile() {
  showLoading();
  try {
    // We want to fetch user metadata and their posts. We can fetch all posts and filter them,
    // or call an endpoint. For simplicity, we fetch from our paginated posts, but let's query the 
    // posts endpoint and set query to author name or fetch all. Wait, if we call GET /api/posts?limit=100
    // we can get posts. Let's filter posts written by the user.
    const data = await api.get('/api/posts?limit=100');
    const userPosts = data.posts.filter(post => post.author && post.author._id === state.user._id);

    const initialLetter = state.user.name ? state.user.name.charAt(0).toUpperCase() : 'U';

    let html = `
      <div class="container">
        <div class="profile-grid">
          <!-- Sidebar -->
          <aside class="profile-sidebar glass">
            <div class="profile-avatar-wrapper">
              <div class="profile-avatar">${initialLetter}</div>
            </div>
            <h2 class="profile-name">${escapeHTML(state.user.name)}</h2>
            <p class="profile-email">${escapeHTML(state.user.email)}</p>
            
            <div class="profile-meta-info">
              <div><i class="fa-solid fa-feather"></i> Published Posts: <strong>${userPosts.length}</strong></div>
              <div><i class="fa-solid fa-shield-halved"></i> Member Role: <strong>Writer</strong></div>
            </div>
          </aside>

          <!-- Main Posts List -->
          <section class="profile-posts-section">
            <h2>Your Written Stories</h2>
    `;

    if (userPosts.length === 0) {
      html += `
        <div class="no-posts-placeholder glass">
          <i class="fa-solid fa-pen-fancy"></i>
          <p>You haven't written any posts yet. Start sharing your ideas with the world!</p>
          <a href="#create" class="btn-register" style="display:inline-block;">Write Your First Post</a>
        </div>
      `;
    } else {
      html += `<div class="posts-grid" style="grid-template-columns: 1fr; gap: 20px;">`;
      
      userPosts.forEach(post => {
        const excerpt = post.content.length > 180 ? post.content.substring(0, 180) + '...' : post.content;
        const likesCount = post.likes ? post.likes.length : 0;

        html += `
          <article class="post-card glass">
            <div class="post-card-body" style="padding: 24px;">
              <div class="post-meta">
                <span class="post-date"><i class="fa-solid fa-calendar"></i> Published: ${formatDate(post.createdAt)}</span>
              </div>
              <h3 class="post-card-title" style="font-size: 1.25rem;"><a href="#post/${post._id}">${escapeHTML(post.title)}</a></h3>
              <p class="post-card-excerpt" style="font-size: 0.9rem; margin-bottom: 16px;">${escapeHTML(excerpt)}</p>
              
              <div class="post-card-footer" style="padding-top: 16px;">
                <a href="#post/${post._id}" class="read-more-link" style="font-size: 0.85rem;">View post <i class="fa-solid fa-arrow-right"></i></a>
                <div style="display:flex; gap:12px; align-items:center;">
                  <span class="likes-badge" style="margin-right: 12px;"><i class="fa-solid fa-heart"></i> ${likesCount}</span>
                  <a href="#edit/${post._id}" class="action-btn btn-edit" style="padding: 4px 10px; font-size: 0.8rem;"><i class="fa-solid fa-pen"></i> Edit</a>
                </div>
              </div>
            </div>
          </article>
        `;
      });

      html += `</div>`;
    }

    html += `
          </section>
        </div>
      </div>
    `;

    appContent.innerHTML = html;

  } catch (error) {
    appContent.innerHTML = `
      <div class="container" style="text-align:center; padding: 100px 0;">
        <i class="fa-solid fa-circle-exclamation" style="font-size: 3rem; color: var(--danger); margin-bottom: 20px;"></i>
        <h2>Failed to Load Profile</h2>
        <a href="#home" class="btn-register" style="margin-top: 20px; display: inline-block;">Back to Feed</a>
      </div>
    `;
  }
}

// ==========================================================================
// SECURITY / SANITIZATION UTILITY
// ==========================================================================
function escapeHTML(str) {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
