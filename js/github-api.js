// GitHub API Integration
class GitHubAPI {
    constructor(username) {
        this.username = username;
        this.baseURL = 'https://api.github.com';
        this.cache = new Map();
        this.cacheTimeout = 5 * 60 * 1000; // 5 minutes
    }

    // Cache management
    getCachedData(key) {
        const cached = this.cache.get(key);
        if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
            return cached.data;
        }
        return null;
    }

    setCachedData(key, data) {
        this.cache.set(key, {
            data: data,
            timestamp: Date.now()
        });
    }

    // Fetch with error handling and caching - 100% SAFE
    async fetchWithCache(url, cacheKey) {
        const cached = this.getCachedData(cacheKey);
        if (cached) {
            return cached;
        }

        try {
            // Add timeout to prevent hanging requests
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout

            const response = await fetch(url, {
                signal: controller.signal,
                headers: {
                    'Accept': 'application/vnd.github.v3+json',
                    'User-Agent': 'Portfolio-Website'
                }
            });

            clearTimeout(timeoutId);

            if (!response.ok) {
                if (response.status === 404) {
                    console.warn(`Resource not found: ${cacheKey}`);
                    return null;
                }
                if (response.status === 403) {
                    console.warn(`Rate limit exceeded for: ${cacheKey}`);
                    return null;
                }
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();
            this.setCachedData(cacheKey, data);
            return data;
        } catch (error) {
            if (error.name === 'AbortError') {
                console.warn(`Request timeout for: ${cacheKey}`);
            } else {
                console.error(`Error fetching ${cacheKey}:`, error);
            }
            return null;
        }
    }

    // Get user profile
    async getProfile() {
        return await this.fetchWithCache(
            `${this.baseURL}/users/${this.username}`,
            'profile'
        );
    }

    // Get repositories
    async getRepositories(limit = 6) {
        const repos = await this.fetchWithCache(
            `${this.baseURL}/users/${this.username}/repos?sort=updated&per_page=${limit}`,
            'repositories'
        );
        return repos || [];
    }

    // Get repository languages
    async getRepositoryLanguages(repoName) {
        return await this.fetchWithCache(
            `${this.baseURL}/repos/${this.username}/${repoName}/languages`,
            `languages-${repoName}`
        );
    }

    // Get all languages across repositories
    async getAllLanguages() {
        const repos = await this.getRepositories(50); // Get more repos for language analysis
        const languageStats = {};

        for (const repo of repos) {
            if (repo.language) {
                languageStats[repo.language] = (languageStats[repo.language] || 0) + 1;
            }
        }

        return languageStats;
    }

    // Update profile picture and name
    async updateProfilePicture() {
        const profile = await this.getProfile();
        if (profile && profile.avatar_url) {
            // Update hero avatar
            const heroAvatar = document.querySelector('.avatar-placeholder');
            if (heroAvatar) {
                heroAvatar.innerHTML = `<img src="${profile.avatar_url}" alt="Profile Picture" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover;">`;
            }

            // Update about photo
            const aboutPhoto = document.querySelector('.photo-placeholder');
            if (aboutPhoto) {
                aboutPhoto.innerHTML = `<img src="${profile.avatar_url}" alt="Profile Picture" style="width: 100%; height: 100%; border-radius: 50%; object-fit: cover;">`;
            }

            // Update name from GitHub profile
            if (profile.name) {
                const heroName = document.querySelector('.hero-name');
                if (heroName) {
                    heroName.textContent = profile.name;
                }

                const aboutName = document.querySelector('.about-bio h3');
                if (aboutName) {
                    aboutName.textContent = `Hi there! I'm ${profile.name}`;
                }
            }

            // Update bio if available
            if (profile.bio) {
                const aboutBio = document.querySelector('.about-bio p:first-of-type');
                if (aboutBio) {
                    aboutBio.textContent = profile.bio;
                }
            }

            // Note: Location is manually set in HTML to "Davao City, Japan"
            // Not updating from GitHub to preserve custom location
        }
    }

    // Update GitHub stats
    async updateGitHubStats() {
        const profile = await this.getProfile();
        if (profile) {
            // Update repository count
            const repoCount = document.querySelector('.highlight-item:first-child .highlight-number');
            if (repoCount) {
                repoCount.textContent = profile.public_repos;
            }

            // Update followers if you want to show that instead
            const followersElement = document.querySelector('[data-github-followers]');
            if (followersElement) {
                followersElement.textContent = profile.followers;
            }
        }
    }

    // Create project card from repository data
    createProjectCard(repo) {
        const techTags = repo.language ? `<span class="tech-tag">${repo.language}</span>` : '';
        const stars = repo.stargazers_count > 0 ? `⭐ ${repo.stargazers_count}` : '';
        const description = repo.description || 'No description available';
        
        return `
            <article class="project-card" data-category="github">
                <div class="project-image">
                    <div class="project-thumbnail github-repo"></div>
                </div>
                <div class="project-info">
                    <h3 class="project-title">${repo.name}</h3>
                    <p class="project-description">${description}</p>
                    <div class="project-tech">
                        ${techTags}
                        ${stars ? `<span class="tech-tag stars">${stars}</span>` : ''}
                    </div>
                    <div class="project-links">
                        ${repo.homepage ? `<a href="${repo.homepage}" class="project-link" target="_blank">Live Demo</a>` : ''}
                        <a href="${repo.html_url}" class="project-link" target="_blank">Source Code</a>
                    </div>
                </div>
            </article>
        `;
    }

    // Update projects section with GitHub repositories
    async updateProjects() {
        const repos = await this.getRepositories(6);
        const projectsGrid = document.querySelector('.projects-grid');
        
        if (repos && repos.length > 0 && projectsGrid) {
            // Clear existing projects or keep some and add GitHub ones
            const githubProjects = repos.map(repo => this.createProjectCard(repo)).join('');
            
            // Add GitHub projects to the grid
            projectsGrid.innerHTML = githubProjects + projectsGrid.innerHTML;
            
            // Add GitHub filter button
            const filtersContainer = document.querySelector('.project-filters');
            if (filtersContainer && !document.querySelector('[data-filter="github"]')) {
                const githubFilter = document.createElement('button');
                githubFilter.className = 'filter-btn';
                githubFilter.setAttribute('data-filter', 'github');
                githubFilter.textContent = 'GitHub Repos';
                filtersContainer.appendChild(githubFilter);
            }
        }
    }

    // Update skills based on GitHub language usage
    async updateSkills() {
        const languages = await this.getAllLanguages();
        const skillsSection = document.querySelector('.skills-content');
        
        if (languages && Object.keys(languages).length > 0 && skillsSection) {
            // Create GitHub skills category
            const githubSkillsHTML = this.createGitHubSkillsSection(languages);
            skillsSection.insertAdjacentHTML('beforeend', githubSkillsHTML);
        }
    }

    // Create GitHub skills section - REAL DATA FROM YOUR REPOSITORIES
    createGitHubSkillsSection(languages) {
        if (!languages || Object.keys(languages).length === 0) {
            return `
                <div class="skills-category github-skills">
                    <h3 class="category-title">GitHub Languages</h3>
                    <div class="skills-list">
                        <p style="text-align: center; color: var(--text-muted); padding: var(--space-4);">
                            📊 Real-time data from your GitHub repositories will appear here
                        </p>
                    </div>
                </div>
            `;
        }

        const sortedLanguages = Object.entries(languages)
            .sort(([,a], [,b]) => b - a)
            .slice(0, 8); // Top 8 languages

        const maxCount = Math.max(...Object.values(languages));
        
        const skillItems = sortedLanguages.map(([language, count]) => {
            const percentage = Math.round((count / maxCount) * 100);
            return `
                <div class="skill-item">
                    <div class="skill-info">
                        <span class="skill-name">${language}</span>
                        <span class="skill-percentage">${count} repos</span>
                    </div>
                    <div class="skill-bar">
                        <div class="skill-progress" data-width="${percentage}" style="width: ${percentage}%"></div>
                    </div>
                </div>
            `;
        }).join('');

        return `
            <div class="skills-category github-skills">
                <h3 class="category-title">GitHub Languages (Real Data)</h3>
                <div class="skills-list">
                    ${skillItems}
                </div>
                <p style="text-align: center; font-size: var(--font-size-xs); color: var(--text-muted); margin-top: var(--space-2);">
                    📊 Live data from your ${Object.values(languages).reduce((a, b) => a + b, 0)} repositories
                </p>
            </div>
        `;
    }

    // Initialize all GitHub integrations - 100% SAFE
    async init() {
        try {
            console.log('Initializing GitHub API integration...');
            
            // Show loading state
            this.showLoadingState();
            
            // Update all sections with individual error handling
            const results = await Promise.allSettled([
                this.updateProfilePicture().catch(e => console.warn('Profile update failed:', e)),
                this.updateGitHubStats().catch(e => console.warn('Stats update failed:', e)),
                this.updateProjects().catch(e => console.warn('Projects update failed:', e)),
                this.updateSkills().catch(e => console.warn('Skills update failed:', e))
            ]);
            
            // Hide loading state
            this.hideLoadingState();
            
            // Check if at least one operation succeeded
            const successCount = results.filter(r => r.status === 'fulfilled').length;
            if (successCount > 0) {
                console.log(`GitHub API integration completed! ${successCount}/4 operations successful.`);
            } else {
                console.warn('GitHub API integration completed with limited functionality.');
            }
        } catch (error) {
            console.error('Error initializing GitHub API:', error);
            this.hideLoadingState();
            // Portfolio still works without GitHub integration
            console.log('Portfolio running in fallback mode (without GitHub integration)');
        }
    }

    // Show loading state
    showLoadingState() {
        const loadingElements = document.querySelectorAll('.github-loading');
        loadingElements.forEach(el => el.style.display = 'block');
    }

    // Hide loading state
    hideLoadingState() {
        const loadingElements = document.querySelectorAll('.github-loading');
        loadingElements.forEach(el => el.style.display = 'none');
    }
}

// Export for use in main.js
window.GitHubAPI = GitHubAPI;