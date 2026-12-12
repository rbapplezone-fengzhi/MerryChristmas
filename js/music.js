export function initMusic(button) {
    const player = document.getElementById('christmas-audio');
    const feedback = document.getElementById('music-feedback');
    let feedbackTimer;

    function showFeedback(message, duration = 0) {
        clearTimeout(feedbackTimer);
        feedback.textContent = message;
        feedback.hidden = false;
        if (duration) feedbackTimer = setTimeout(() => { feedback.hidden = true; }, duration);
    }

    function syncState() {
        const playing = !player.paused;
        button.setAttribute('aria-pressed', String(playing));
        button.setAttribute('aria-label', playing ? '暂停圣诞音乐' : '播放圣诞音乐');
    }

    button.addEventListener('click', () => {
        if (player.paused) {
            showFeedback('音乐加载中…');
            button.classList.add('is-loading');
            player.play().catch(() => {
                button.classList.remove('is-loading');
                button.setAttribute('aria-label', '音乐播放失败，请重试');
                showFeedback('播放失败，请再点一次', 4000);
            });
        }
        else player.pause();
    });
    player.addEventListener('play', syncState);
    player.addEventListener('playing', () => {
        button.classList.remove('is-loading');
        showFeedback('正在播放', 1500);
    });
    player.addEventListener('waiting', () => showFeedback('音乐加载中…'));
    player.addEventListener('pause', () => {
        button.classList.remove('is-loading');
        syncState();
        showFeedback('已暂停', 1500);
    });
    player.addEventListener('error', () => {
        button.classList.remove('is-loading');
        showFeedback('音乐加载失败，请稍后重试', 4000);
    });
    syncState();
}
