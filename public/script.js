const openCode = document.getElementById('openCode');
const closeCode = document.getElementById('closeCode');
const codeModal = document.getElementById('codeModal');
const searchInput = document.getElementById('searchInput');
const sectionsList = document.getElementById('sectionsList');
const articlesList = document.getElementById('articlesList');
const clearSearch = document.getElementById('clearSearch');

let sections = [];
let currentChapter = null;
let currentArticles = [];
let isSearchMode = false;
let currentSearchQuery = '';

searchInput.addEventListener('input', () => {
    searchArticles(searchInput.value.trim());
});

searchInput.addEventListener('input', () => {
    clearSearch.classList.toggle('visible', searchInput.value.length > 0);
});

clearSearch.addEventListener('click', () => {
    searchInput.value = '';
    clearSearch.classList.remove('visible');
    isSearchMode = false;
    currentSearchQuery = '';
    articlesList.innerHTML = '<p class="empty-message">Выберите раздел для просмотра статей</p>';
    searchInput.focus();
});

openCode.addEventListener('click', () => {
    codeModal.classList.add('active');
    loadSections();
});

closeCode.addEventListener('click', () => {
    codeModal.classList.remove('active');
});

codeModal.addEventListener('click', (event) => {
    if (event.target === codeModal) {
        codeModal.classList.remove('active');
    }
});

document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
        codeModal.classList.remove('active');
    }
});

async function loadSections() {
    if (sections.length) return;

    try {
        const response = await fetch('/api/sections');

        if (!response.ok) {
            throw new Error('Ошибка загрузки разделов');
        }

        const data = await response.json();

        const grouped = new Map();

        data.forEach(item => {
            if (!grouped.has(item.section_id)) {
                grouped.set(item.section_id, {
                    id: item.section_id,
                    roman: item.roman_number,
                    title: item.section_title,
                    chapters: []
                });
            }

            grouped.get(item.section_id).chapters.push({
                id: item.chapter_id,
                number: item.chapter_number,
                title: item.chapter_title
            });
        });

        sections = Array.from(grouped.values());
        renderSections();

    } catch (error) {
        sectionsList.textContent = 'Не удалось загрузить разделы';
        console.error(error);
    }
}

function renderSections() {
    sectionsList.innerHTML = '';

    sections.forEach(section => {
        const button = document.createElement('button');

        button.className = 'section-button';

        if (currentChapter && section.chapters.some(chapter => chapter.id === currentChapter.id)) {
            button.classList.add('active');
        }

        button.textContent = `Раздел ${section.roman}`;

        button.addEventListener('click', () => {
            currentChapter = null;
            renderSections();
            renderChapters(section);
        });

        sectionsList.appendChild(button);
    });
}

function renderChapters(section) {
    articlesList.innerHTML = '';

    const heading = document.createElement('h3');
    heading.className = 'content-heading';
    heading.textContent = `Раздел ${section.roman}. ${section.title}`;

    articlesList.appendChild(heading);

    section.chapters.forEach(chapter => {
        const button = document.createElement('button');

        button.className = 'chapter-button';

        if (currentChapter && currentChapter.id === chapter.id) {
            button.classList.add('active');
        }

        button.innerHTML = `<strong>Глава ${chapter.number}</strong> — ${chapter.title}`;

        button.addEventListener('click', () => {
            loadArticles(chapter);
        });

        articlesList.appendChild(button);
    });
}

async function loadArticles(chapter) {
    currentChapter = chapter;
    renderSections();
    articlesList.innerHTML = '<p class="empty-message">Загрузка статей...</p>';

    try {
        const response = await fetch(`/api/chapters/${chapter.id}/articles`);

        if (!response.ok) {
            throw new Error('Ошибка загрузки статей');
        }

        currentArticles = await response.json();
        articlesList.innerHTML = '';

        const heading = document.createElement('h3');
        heading.className = 'content-heading';
        heading.textContent = `Глава ${chapter.number}. ${chapter.title}`;

        articlesList.appendChild(heading);

        if (currentArticles.length === 0) {
            articlesList.innerHTML += '<p class="empty-message">В этой главе нет статей.</p>';
            return;
        }

        currentArticles.forEach(article => {
            const button = document.createElement('button');

            button.className = 'chapter-button';
            button.innerHTML = `<strong>Статья ${article.article_number}</strong> — ${article.title}`;

            button.addEventListener('click', () => {
                loadArticle(article);
            });

            articlesList.appendChild(button);
        });

    } catch (error) {
        articlesList.innerHTML = '<p class="empty-message">Не удалось загрузить статьи.</p>';
        console.error(error);
    }
}

async function loadArticle(article) {
    articlesList.innerHTML = '<p class="empty-message">Загрузка статьи...</p>';

    try {
        const response = await fetch(`/api/articles/${article.id}`);

        if (!response.ok) {
            throw new Error('Ошибка загрузки статьи');
        }

        const parts = await response.json();

        articlesList.innerHTML = '';

        const articleIndex = currentArticles.findIndex(item => item.id === article.id);
        const navigation = document.createElement('div');
        navigation.className = 'article-navigation';

        const backButton = document.createElement('button');

        backButton.textContent = isSearchMode
            ? '← К результатам поиска'
            : '← К списку статей';

        backButton.addEventListener('click', () => {
            if (isSearchMode) {
                searchArticles(currentSearchQuery);
            } else {
                loadArticles(currentChapter);
            }
        });
        navigation.appendChild(backButton);

        const previousArticle = document.createElement('button');
        previousArticle.textContent = '← Предыдущая статья';
        previousArticle.disabled = articleIndex <= 0;
        previousArticle.addEventListener('click', () => {
            loadArticle(currentArticles[articleIndex - 1]);
        });
        navigation.appendChild(previousArticle);

        const nextArticle = document.createElement('button');
        nextArticle.textContent = 'Следующая статья →';
        nextArticle.disabled = articleIndex === -1 || articleIndex >= currentArticles.length - 1;
        nextArticle.addEventListener('click', () => {
            loadArticle(currentArticles[articleIndex + 1]);
        });
        navigation.appendChild(nextArticle);

        const allChapters = sections.flatMap(section => section.chapters);
        const chapterIndex = allChapters.findIndex(item => item.id === currentChapter.id);

        const previousChapter = document.createElement('button');
        previousChapter.textContent = '← Предыдущая глава';
        previousChapter.disabled = chapterIndex <= 0;
        previousChapter.addEventListener('click', () => {
            loadArticles(allChapters[chapterIndex - 1]);
        });
        navigation.appendChild(previousChapter);

        const nextChapter = document.createElement('button');
        nextChapter.textContent = 'Следующая глава →';
        nextChapter.disabled = chapterIndex === -1 || chapterIndex >= allChapters.length - 1;
        nextChapter.addEventListener('click', () => {
            loadArticles(allChapters[chapterIndex + 1]);
        });
        navigation.appendChild(nextChapter);

        articlesList.appendChild(navigation);

        
        const currentSection = sections.find(section =>
            section.chapters.some(chapter => chapter.id === currentChapter.id)
        );

        const breadcrumbs = document.createElement('div');
        breadcrumbs.className = 'breadcrumbs';

        const sectionLink = document.createElement('button');
        sectionLink.textContent = `Раздел ${currentSection.roman}`;
        sectionLink.addEventListener('click', () => {
            renderSections();
            articlesList.innerHTML = '<p class="empty-message">Выберите раздел для просмотра статей</p>';
        });
        breadcrumbs.appendChild(sectionLink);

        const separator1 = document.createElement('span');
        separator1.textContent = '›';
        breadcrumbs.appendChild(separator1);

        const chapterLink = document.createElement('button');
        chapterLink.textContent = `Глава ${currentChapter.number}`;
        chapterLink.addEventListener('click', () => loadArticles(currentChapter));
        breadcrumbs.appendChild(chapterLink);

        const separator2 = document.createElement('span');
        separator2.textContent = '›';
        breadcrumbs.appendChild(separator2);

        const articleLabel = document.createElement('span');
        articleLabel.textContent = `Статья ${article.article_number}`;
        articleLabel.className = 'breadcrumb-current';
        breadcrumbs.appendChild(articleLabel);

        articlesList.appendChild(breadcrumbs);

        const heading = document.createElement('h3');
        heading.className = 'content-heading';
        heading.textContent = `Статья ${article.article_number}. ${article.title}`;

        articlesList.appendChild(heading);


        if (parts.length === 0) {
            const message = document.createElement('p');
            message.className = 'empty-message';
            message.textContent = 'Содержание статьи отсутствует.';
            articlesList.appendChild(message);
            return;
        }

        parts.forEach(part => {
            const partBlock = document.createElement('div');
            partBlock.className = 'article-part';

            const partText = document.createElement('p');
            partText.textContent = part.full_text;
            partBlock.appendChild(partText);

            part.points.forEach(point => {
                const pointText = document.createElement('p');
                pointText.className = 'article-point';
                pointText.textContent = `${point.point_marker} ${point.full_text}`;
                partBlock.appendChild(pointText);
            });

            articlesList.appendChild(partBlock);
        });

    } catch (error) {
        articlesList.innerHTML = '<p class="empty-message">Не удалось загрузить содержание статьи.</p>';
        console.error(error);
    }
}

function highlightText(element, text, query) {
    element.textContent = '';

    if (!query) {
        element.textContent = text;
        return;
    }

    const lowerText = text.toLowerCase();
    const lowerQuery = query.toLowerCase();

    let position = 0;
    let index;

    while ((index = lowerText.indexOf(lowerQuery, position)) !== -1) {
        element.appendChild(
            document.createTextNode(text.slice(position, index))
        );

        const mark = document.createElement('mark');
        mark.className = 'search-highlight';
        mark.textContent = text.slice(index, index + query.length);

        element.appendChild(mark);
        position = index + query.length;
    }

    element.appendChild(
        document.createTextNode(text.slice(position))
    );
}

async function searchArticles(query) {
    if (!query) {
    isSearchMode = false;
    currentSearchQuery = '';
    articlesList.innerHTML = '<p class="empty-message">Выберите раздел для просмотра статей</p>';
    return;
    }

    isSearchMode = true;
    currentSearchQuery = query;

    articlesList.innerHTML = '<p class="empty-message">Поиск...</p>';

    try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`);

        if (!response.ok) {
            throw new Error('Ошибка поиска');
        }

        const results = await response.json();

        articlesList.innerHTML = '';

        const heading = document.createElement('h3');
        heading.className = 'content-heading';
        heading.textContent = `Результаты поиска: ${results.length}`;
        articlesList.appendChild(heading);

        if (results.length === 0) {
            const message = document.createElement('p');
            message.className = 'empty-message';
            message.textContent = 'Ничего не найдено.';
            articlesList.appendChild(message);
            return;
        }

        results.forEach(article => {
            const button = document.createElement('button');
            button.className = 'chapter-button';

            const title = document.createElement('strong');

            const articleLabel = document.createElement('span');
            highlightText(
                articleLabel,
                `Статья ${article.article_number}`,
                query
            );

            const articleTitle = document.createElement('span');
            highlightText(articleTitle, ` — ${article.title}`, query);

            title.appendChild(articleLabel);
            title.appendChild(articleTitle);

            const details = document.createElement('p');
            details.textContent = `Раздел ${article.roman_number} · Глава ${article.chapter_number}`;

            button.appendChild(title);
            button.appendChild(details);

            button.addEventListener('click', async () => {
                const chapter = sections
                    .flatMap(section => section.chapters)
                    .find(item => item.id === article.chapter_id);

                if (chapter) {
                    await loadArticles(chapter);
                    await loadArticle(article);
                }
            });

            articlesList.appendChild(button);
        });

    } catch (error) {
        articlesList.innerHTML = '<p class="empty-message">Не удалось выполнить поиск.</p>';
        console.error(error);
    }
}
