/* ==========================================================================
   KIK DIGITAL CHAMPION - GAMEPLAY & INTERACTION LOGIC
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  
  // ==========================================================================
  // 1. GAME STATE & LOCALSTORAGE
  // ==========================================================================
  
  const DEFAULT_STATE = {
    xp: 0,
    currentLevel: 1,
    unlockedLevels: [1],
    completedLevels: [],
    badges: [], // 'empathizer', 'innovator'
    levelProgress: {
      1: 0, // 0 = locked, 20 = complete (percentage based on total progress)
      2: 0, // 40 = complete
      3: 0, // 60 = complete
      4: 0, // 80 = complete
      5: 0  // 100 = complete
    }
  };

  let state = { ...DEFAULT_STATE };
  let isMuted = false;

  // Load game state
  function loadState() {
    const saved = localStorage.getItem('kik_digital_champion_state');
    if (saved) {
      try {
        state = JSON.parse(saved);
        // Ensure default properties exist in loaded state
        if (!state.levelProgress) state.levelProgress = { ...DEFAULT_STATE.levelProgress };
      } catch (e) {
        state = { ...DEFAULT_STATE };
      }
    } else {
      state = { ...DEFAULT_STATE };
    }
    updateUI();
  }

  // Save game state
  function saveState() {
    localStorage.setItem('kik_digital_champion_state', JSON.stringify(state));
  }

  // Reset game state
  function resetState() {
    state = {
      xp: 0,
      currentLevel: 1,
      unlockedLevels: [1],
      completedLevels: [],
      badges: [],
      levelProgress: { 1: 20, 2: 0, 3: 0, 4: 0, 5: 0 } // Level 1 is always unlocked and ready
    };
    saveState();
    loadState();
    // Reset individual game UI elements
    resetLevel1Gameplay();
    resetLevel2Gameplay();
    resetLevel3Gameplay();
    resetLevel4Gameplay();
    resetLevel5Gameplay();
  }

  // ==========================================================================
  // 2. AUDIO SYNTHESISER (Web Audio API)
  // ==========================================================================
  
  let audioCtx = null;

  function initAudio() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
  }

  function playTone(freq, type, duration, delay = 0, volume = 0.1) {
    if (isMuted) return;
    initAudio();
    
    setTimeout(() => {
      try {
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        
        osc.type = type;
        osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
        
        gainNode.gain.setValueAtTime(volume, audioCtx.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.00001, audioCtx.currentTime + duration);
        
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        osc.start();
        osc.stop(audioCtx.currentTime + duration);
      } catch (e) {
        console.warn("Audio Context blocked or unsupported:", e);
      }
    }, delay * 1000);
  }

  function playClickSound() {
    playTone(600, 'sine', 0.08, 0, 0.15);
  }

  function playSuccessSound() {
    playTone(523.25, 'sine', 0.1, 0, 0.15); // C5
    playTone(659.25, 'sine', 0.1, 0.1, 0.15); // E5
    playTone(783.99, 'sine', 0.1, 0.2, 0.15); // G5
    playTone(1046.50, 'sine', 0.3, 0.3, 0.2); // C6
  }

  function playBadgeUnlockSound() {
    const notes = [587.33, 698.46, 880, 1046.5, 1318.51]; // D5, F5, A5, C6, E6
    notes.forEach((freq, index) => {
      playTone(freq, 'triangle', 0.3, index * 0.08, 0.12);
    });
  }

  function playVictorySound() {
    // Triumphant fan-fare
    const tempo = 0.15;
    playTone(261.63, 'square', 0.15, 0, 0.1);      // C4
    playTone(329.63, 'square', 0.15, tempo, 0.1);  // E4
    playTone(392.00, 'square', 0.15, tempo*2, 0.1); // G4
    playTone(523.25, 'square', 0.3, tempo*3, 0.15); // C5
    playTone(392.00, 'square', 0.15, tempo*5, 0.1); // G4
    playTone(523.25, 'square', 0.6, tempo*6, 0.2);  // C5
  }

  // Audio Toggle Button
  const audioBtn = document.getElementById('audio-toggle');
  const soundOnIcon = audioBtn.querySelector('.icon-sound-on');
  const soundOffIcon = audioBtn.querySelector('.icon-sound-off');

  audioBtn.addEventListener('click', () => {
    isMuted = !isMuted;
    if (isMuted) {
      soundOnIcon.classList.add('hidden');
      soundOffIcon.classList.remove('hidden');
    } else {
      soundOnIcon.classList.remove('hidden');
      soundOffIcon.classList.add('hidden');
      initAudio();
      playClickSound();
    }
  });

  // ==========================================================================
  // 3. UI SYNC & RENDERING
  // ==========================================================================
  
  function updateUI() {
    // 1. Sync score XP
    document.getElementById('score-xp').textContent = `${state.xp} XP`;
    const prestasiXp = document.getElementById('prestasi-xp-val');
    if (prestasiXp) prestasiXp.textContent = state.xp;

    // 2. Sync badges status
    const badgeEmp = document.getElementById('badge-empathizer');
    const badgeInn = document.getElementById('badge-innovator');
    const cardBadgeEmp = document.getElementById('card-badge-empathizer');
    const cardBadgeInn = document.getElementById('card-badge-innovator');

    if (state.badges.includes('empathizer')) {
      badgeEmp.classList.remove('locked');
      badgeEmp.setAttribute('title', 'Lencana Terbuka: Empathizer Terverifikasi!');
      if (cardBadgeEmp) {
        cardBadgeEmp.classList.remove('greyed');
        cardBadgeEmp.querySelector('.badge-status-tag').textContent = 'Terbuka';
        cardBadgeEmp.querySelector('.badge-status-tag').style.background = 'var(--success-light)';
        cardBadgeEmp.querySelector('.badge-status-tag').style.color = 'var(--success)';
      }
    } else {
      badgeEmp.classList.add('locked');
    }

    if (state.badges.includes('innovator')) {
      badgeInn.classList.remove('locked');
      badgeInn.setAttribute('title', 'Lencana Terbuka: KIK Digital Champion Innovator!');
      if (cardBadgeInn) {
        cardBadgeInn.classList.remove('greyed');
        cardBadgeInn.querySelector('.badge-status-tag').textContent = 'Terbuka';
        cardBadgeInn.querySelector('.badge-status-tag').style.background = 'var(--success-light)';
        cardBadgeInn.querySelector('.badge-status-tag').style.color = 'var(--success)';
      }
    } else {
      badgeInn.classList.add('locked');
    }

    // Prestasi status text
    const prestText = document.getElementById('prestasi-status-text');
    const prestBar = document.getElementById('prestasi-progress-bar');
    if (prestText && prestBar) {
      const percentage = (state.xp / 1250) * 100;
      prestBar.style.width = `${percentage}%`;
      
      if (state.xp >= 1250) {
        prestText.innerHTML = "<strong>Luar Biasa!</strong> Anda telah menguasai seluruh materi Inovasi Digital UMKM.";
      } else if (state.xp >= 750) {
        prestText.innerHTML = "<strong>Hebat!</strong> Anda sudah mendapatkan Lencana <em>Empathizer</em>. Teruskan hingga selesai!";
      } else if (state.xp > 0) {
        prestText.innerHTML = "Lanjutkan bermain untuk membuka lencana pertama Anda!";
      } else {
        prestText.innerHTML = "Mulailah petualangan untuk membuka lencana pertama Anda!";
      }
    }

    // 3. Sync level card progress and lock states
    for (let lvl = 1; lvl <= 5; lvl++) {
      const card = document.getElementById(`card-level-${lvl}`);
      if (!card) continue;

      const isUnlocked = state.unlockedLevels.includes(lvl);
      const isCompleted = state.completedLevels.includes(lvl);
      const progressBar = card.querySelector('.level-progress-bar');
      const progressText = card.querySelector('.level-progress-text');

      // Clear states
      card.classList.remove('level-locked', 'level-active', 'level-completed');

      if (isCompleted) {
        card.classList.add('level-completed');
        progressBar.style.width = '100%';
        progressText.textContent = 'Selesai 100%';
      } else if (isUnlocked) {
        card.classList.add('level-active');
        // Set intermediate progress
        const progValue = lvl === 1 ? 20 : lvl === 2 ? 40 : lvl === 3 ? 60 : lvl === 4 ? 80 : 0;
        progressBar.style.width = `${progValue}%`;
        progressText.textContent = `Aktif (${progValue}%)`;
      } else {
        card.classList.add('level-locked');
        progressBar.style.width = '0%';
        progressText.textContent = 'Terkunci';
      }
    }

    // 4. Sync certificate name in Victory Dialog
    const certName = document.querySelector('.player-cert-name');
    const inputNameEl = document.getElementById('input-player-name');
    if (certName && inputNameEl) {
      certName.textContent = inputNameEl.value || "Siswa KIK Hebat";
    }
  }

  // ==========================================================================
  // 4. DIALOG / MODAL ROUTING CONTROLS
  // ==========================================================================
  
  // Custom dialog open/close helpers that play click sound
  function openModal(dialogId) {
    playClickSound();
    const dialog = document.getElementById(dialogId);
    if (dialog) {
      dialog.showModal();
    }
  }

  function closeModal(dialog) {
    playClickSound();
    if (dialog) {
      dialog.close();
    }
  }

  // Setup standard close buttons on all dialogs
  document.querySelectorAll('.btn-close-dialog, .btn-close-modal').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const dialog = e.target.closest('dialog');
      closeModal(dialog);
    });
  });

  // Nav items list
  const navItems = document.querySelectorAll('.nav-item');

  // Synchronize tab highlights based on current screen visible
  function syncActiveTabHighlight() {
    const splash = document.getElementById('splash-screen');
    const isSplashVisible = splash && !splash.classList.contains('hidden');
    
    navItems.forEach(n => n.classList.remove('active'));
    if (isSplashVisible) {
      const homeBtn = document.getElementById('nav-home');
      if (homeBtn) homeBtn.classList.add('active');
    } else {
      const levelsBtn = document.getElementById('nav-levels');
      if (levelsBtn) levelsBtn.classList.add('active');
    }
  }

  let isOnboardingMateri = false;
  let isResettingFromVictory = false;

  // Register close listener on all dialogs to sync highlight
  document.querySelectorAll('dialog').forEach(dialog => {
    dialog.addEventListener('close', () => {
      if (dialog.id === 'dialog-materi') {
        if (isOnboardingMateri) {
          isOnboardingMateri = false;
          
          // Switch to Level Peta
          navItems.forEach(n => n.classList.remove('active'));
          const levelsBtn = document.getElementById('nav-levels');
          if (levelsBtn) levelsBtn.classList.add('active');
          
          // Scroll map to active card
          const activeCard = document.querySelector('.level-card.level-active');
          if (activeCard) {
            activeCard.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
          }
          return;
        }
      }
      
      if (dialog.id === 'dialog-victory') {
        if (isResettingFromVictory) {
          isResettingFromVictory = false;
          syncActiveTabHighlight();
          return;
        }
        
        // After completing, highlight Prestasi tab and open it
        navItems.forEach(n => n.classList.remove('active'));
        const prestasiBtn = document.getElementById('nav-prestasi');
        if (prestasiBtn) prestasiBtn.classList.add('active');
        openModal('dialog-prestasi');
        return;
      }
      
      syncActiveTabHighlight();
    });
  });

  // Nav item tabs implementation
  navItems.forEach(item => {
    item.addEventListener('click', () => {
      const tab = item.getAttribute('data-tab');
      if (tab === 'materi') {
        navItems.forEach(n => n.classList.remove('active'));
        item.classList.add('active');
        openModal('dialog-materi');
      } else if (tab === 'prestasi') {
        navItems.forEach(n => n.classList.remove('active'));
        item.classList.add('active');
        openModal('dialog-prestasi');
      } else if (tab === 'home') {
        playClickSound();
        document.getElementById('splash-screen').classList.remove('hidden');
        syncActiveTabHighlight();
      } else if (tab === 'map') {
        playClickSound();
        document.getElementById('splash-screen').classList.add('hidden');
        syncActiveTabHighlight();
        
        // Focus or scroll main viewport to active node
        const activeCard = document.querySelector('.level-card.level-active');
        if (activeCard) {
          activeCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    });
  });

  // Splash Screen "Pelajari Materi & Mulai"
  document.getElementById('btn-start-game').addEventListener('click', () => {
    playClickSound();
    document.getElementById('splash-screen').classList.add('hidden');
    document.getElementById('game-wrapper').classList.remove('hidden');
    
    // Set onboarding flags and open KIK material first
    isOnboardingMateri = true;
    navItems.forEach(n => n.classList.remove('active'));
    const materiBtn = document.getElementById('nav-materi');
    if (materiBtn) materiBtn.classList.add('active');
    openModal('dialog-materi');
    
    // Auto play background welcome tone after a short delay
    setTimeout(() => {
      playTone(523.25, 'triangle', 0.4, 0, 0.1);
      playTone(659.25, 'triangle', 0.4, 0.2, 0.1);
    }, 500);
  });

  // Reset buttons
  const resetBtn = document.getElementById('btn-reset-game');
  const confirmResetDialog = document.getElementById('dialog-reset-confirm');
  
  resetBtn.addEventListener('click', () => {
    openModal('dialog-reset-confirm');
  });

  document.getElementById('btn-reset-yes').addEventListener('click', () => {
    resetState();
    closeModal(confirmResetDialog);
  });

  document.getElementById('btn-reset-no').addEventListener('click', () => {
    closeModal(confirmResetDialog);
  });

  // Victory Dialog Restart
  document.getElementById('btn-victory-reset').addEventListener('click', () => {
    isResettingFromVictory = true;
    resetState();
    closeModal(document.getElementById('dialog-victory'));
  });

  // Level Card Clicks
  for (let lvl = 1; lvl <= 5; lvl++) {
    const card = document.getElementById(`card-level-${lvl}`);
    card.addEventListener('click', () => {
      if (state.unlockedLevels.includes(lvl)) {
        // Prepare level gameplay
        if (lvl === 1) setupLevel1Gameplay();
        if (lvl === 2) setupLevel2Gameplay();
        if (lvl === 3) setupLevel3Gameplay();
        if (lvl === 4) setupLevel4Gameplay();
        if (lvl === 5) setupLevel5Gameplay();
        
        openModal(`dialog-level-${lvl}`);
      } else {
        // Level is locked. Play a warning flat tone
        playTone(180, 'sine', 0.2, 0, 0.2);
        // Simple visual shake feedback
        card.classList.add('shake');
        setTimeout(() => card.classList.remove('shake'), 500);
      }
    });
  }

  // CSS shake helper class inject
  const styleTag = document.createElement('style');
  styleTag.textContent = `
    .shake {
      animation: shakeAnim 0.4s ease;
    }
    @keyframes shakeAnim {
      0%, 100% { transform: translateX(0); }
      20%, 60% { transform: translateX(-6px); }
      40%, 80% { transform: translateX(6px); }
    }
  `;
  document.head.appendChild(styleTag);

  // ==========================================================================
  // 5. LEVEL 1: JELAJAH MASALAH (EMPATHY) GAMEPLAY
  // ==========================================================================
  
  const l1QuestionsClicked = new Set();
  const l1FindingsList = document.getElementById('level-1-findings');
  const l1SubmitBtn = document.getElementById('btn-level-1-submit');
  const l1DialogueText = document.querySelector('#dialog-level-1 .dialogue-text');

  const l1Data = {
    1: {
      dialogue: "Aduh nak, sepi sekali. Biasanya jam makan siang rame, sekarang jarang yang datang. Banyak pelanggan pindah ke online, tapi bapak nggak ngerti cara daftarnya...",
      finding: "Masalah 1: Penjualan sepi & pelanggan beralih belanja online."
    },
    2: {
      dialogue: "Haduh, bapak cuma catat di buku tulis lusuh ini. Kadang bukunya basah kena kuah, atau lupa taruh di mana. Jadi bapak nggak pernah tahu pasti untung atau ruginya berapa.",
      finding: "Masalah 2: Pembukuan manual di buku tulis sering hilang/rusak."
    },
    3: {
      dialogue: "Pengen banget nak! Tapi bapak bingung, menunya kan banyak, terus bapak sendirian kelola warung. Takut ribet kalau ada pesanan masuk tapi bapak lagi sibuk melayani pembeli di sini.",
      finding: "Masalah 3: Ingin promosi online tapi takut kelola menu & transaksi repot."
    }
  };

  function setupLevel1Gameplay() {
    // Reset state variables for level 1
    l1QuestionsClicked.clear();
    l1DialogueText.textContent = `"Halo nak, selamat datang di warung bapak yang sepi ini. Silakan tanyakan apa saja yang ingin kamu ketahui tentang usaha bakso bapak."`;
    
    // Enable all question buttons
    document.querySelectorAll('#dialog-level-1 .btn-question').forEach(btn => {
      btn.disabled = false;
      btn.style.opacity = '1';
    });

    l1FindingsList.innerHTML = `<li class="empty-finding">Belum ada temuan. Ajukan pertanyaan wawancara di atas untuk menggali empati!</li>`;
    l1SubmitBtn.disabled = true;
  }

  function resetLevel1Gameplay() {
    setupLevel1Gameplay();
  }

  // Handle question clicks
  document.querySelectorAll('#dialog-level-1 .btn-question').forEach(btn => {
    btn.addEventListener('click', (e) => {
      playClickSound();
      const qid = btn.getAttribute('data-qid');
      btn.disabled = true;
      btn.style.opacity = '0.5';
      l1QuestionsClicked.add(qid);

      // 1. Update dialog speech bubble
      l1DialogueText.textContent = `"${l1Data[qid].dialogue}"`;

      // 2. Add finding to lists (Remove empty finding text if it's the first click)
      const empty = l1FindingsList.querySelector('.empty-finding');
      if (empty) empty.remove();

      const li = document.createElement('li');
      li.textContent = l1Data[qid].finding;
      l1FindingsList.appendChild(li);

      // Play minor success pop chime
      playTone(400 + qid * 100, 'sine', 0.15, 0, 0.1);

      // 3. Check if all questions are answered
      if (l1QuestionsClicked.size === 3) {
        l1SubmitBtn.disabled = false;
      }
    });
  });

  // Submit Level 1
  l1SubmitBtn.addEventListener('click', () => {
    if (state.completedLevels.includes(1)) {
      // Already completed. Just unlock level 2
      if (!state.unlockedLevels.includes(2)) state.unlockedLevels.push(2);
      closeModal(document.getElementById('dialog-level-1'));
      updateUI();
      return;
    }

    state.xp += 250;
    state.completedLevels.push(1);
    state.levelProgress[1] = 20; // Completed level 1 progress 20%
    if (!state.unlockedLevels.includes(2)) {
      state.unlockedLevels.push(2);
    }
    
    saveState();
    updateUI();
    closeModal(document.getElementById('dialog-level-1'));
    playSuccessSound();
  });

  // ==========================================================================
  // 6. LEVEL 2: DEFINISI TANTANGAN (DEFINE) GAMEPLAY
  // ==========================================================================
  
  const l2SubmitBtn = document.getElementById('btn-level-2-submit');
  const l2HmwSection = document.getElementById('hmw-section');

  const l2StickyNotes = [
    { id: 'l2-n1', text: "Pelanggan berkurang karena beralih ke belanja online", category: 'main' },
    { id: 'l2-n2', text: "Catatan penjualan di buku tulis sering hilang/rusak", category: 'main' },
    { id: 'l2-n3', text: "Pak Kumis kurang paham teknologi dan takut repot", category: 'main' },
    { id: 'l2-n4', text: "Kuah bakso Pak Kumis kurang gurih menurut satu orang", category: 'distraction' },
    { id: 'l2-n5', text: "Ingin cat semprot gerobak jadi warna merah jambu", category: 'distraction' },
    { id: 'l2-n6', text: "Nama warung ingin diganti jadi 'Bakso Super Galaxy'", category: 'distraction' }
  ];

  let l2Allocations = {}; // id -> destination ('main', 'distraction', or null)

  function setupLevel2Gameplay() {
    l2Allocations = {};
    l2HmwSection.classList.add('hidden');
    l2SubmitBtn.disabled = true;

    // Reset radio selection
    document.querySelectorAll('input[name="hmw-radio"]').forEach(rad => {
      rad.checked = false;
      rad.closest('.hmw-option-card').classList.remove('selected-card');
    });

    renderStickyNotes();
  }

  function resetLevel2Gameplay() {
    setupLevel2Gameplay();
  }

  function renderStickyNotes() {
    const pool = document.getElementById('notes-pool');
    const destMain = document.getElementById('dest-main-problems');
    const destDist = document.getElementById('dest-distractions');

    pool.innerHTML = '';
    destMain.innerHTML = '';
    destDist.innerHTML = '';

    l2StickyNotes.forEach(note => {
      const card = document.createElement('div');
      card.id = note.id;
      card.className = 'sticky-note';
      card.textContent = note.text;
      
      const currentDest = l2Allocations[note.id];
      if (currentDest === 'main') {
        destMain.appendChild(card);
      } else if (currentDest === 'distraction') {
        destDist.appendChild(card);
      } else {
        pool.appendChild(card);
      }

      // Add click handler to move sticky note
      card.addEventListener('click', () => {
        playClickSound();
        moveStickyNote(note.id);
      });
    });

    checkLevel2SortingStatus();
  }

  function moveStickyNote(id) {
    const current = l2Allocations[id];
    if (!current) {
      // From Pool -> try to put in Main first (if under 3 items), otherwise Distraction
      const mainCount = Object.values(l2Allocations).filter(v => v === 'main').length;
      if (mainCount < 3) {
        l2Allocations[id] = 'main';
      } else {
        l2Allocations[id] = 'distraction';
      }
    } else if (current === 'main') {
      // From Main -> Distraction
      l2Allocations[id] = 'distraction';
    } else if (current === 'distraction') {
      // From Distraction -> Back to Pool
      delete l2Allocations[id];
    }
    renderStickyNotes();
  }

  function checkLevel2SortingStatus() {
    // Correct allocation means notes with category 'main' are placed in destination 'main',
    // and notes with category 'distraction' are placed in destination 'distraction'.
    const mainCount = Object.values(l2Allocations).filter(v => v === 'main').length;
    const distCount = Object.values(l2Allocations).filter(v => v === 'distraction').length;
    
    const destMainDiv = document.getElementById('dest-main-problems');
    const destDistDiv = document.getElementById('dest-distractions');

    // Visual helper borders
    destMainDiv.classList.remove('success-drag', 'error-drag');
    destDistDiv.classList.remove('success-drag', 'error-drag');

    if (mainCount === 3 && distCount === 3) {
      // Verify correct matches
      let isCorrect = true;
      l2StickyNotes.forEach(note => {
        if (l2Allocations[note.id] !== note.category) {
          isCorrect = false;
        }
      });

      if (isCorrect) {
        destMainDiv.classList.add('success-drag');
        destDistDiv.classList.add('success-drag');
        // Unhide the HMW options section
        l2HmwSection.classList.remove('hidden');
        // Smooth scroll to HMW section to assist the user
        setTimeout(() => {
          l2HmwSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 150);
      } else {
        destMainDiv.classList.add('error-drag');
        destDistDiv.classList.add('error-drag');
        l2HmwSection.classList.add('hidden');
        l2SubmitBtn.disabled = true;
      }
    } else {
      l2HmwSection.classList.add('hidden');
      l2SubmitBtn.disabled = true;
    }
  }

  // Handle Radio Button Changes for HMW selection
  document.querySelectorAll('input[name="hmw-radio"]').forEach(radio => {
    radio.addEventListener('change', (e) => {
      playClickSound();
      
      // Clear visual selected classes
      document.querySelectorAll('.hmw-option-card').forEach(card => {
        card.classList.remove('selected-card');
      });

      const selectedCard = e.target.closest('.hmw-option-card');
      selectedCard.classList.add('selected-card');

      if (e.target.value === 'correct') {
        l2SubmitBtn.disabled = false;
        // Spark joy sound
        playTone(660, 'sine', 0.1, 0, 0.1);
      } else {
        l2SubmitBtn.disabled = true;
        // Play dull tone
        playTone(200, 'sine', 0.2, 0, 0.1);
      }
    });
  });

  // Submit Level 2
  l2SubmitBtn.addEventListener('click', () => {
    if (state.completedLevels.includes(2)) {
      if (!state.unlockedLevels.includes(3)) state.unlockedLevels.push(3);
      closeModal(document.getElementById('dialog-level-2'));
      updateUI();
      return;
    }

    state.xp += 250;
    state.completedLevels.push(2);
    state.levelProgress[2] = 40; // Completed level 2 progress 40%
    if (!state.unlockedLevels.includes(3)) {
      state.unlockedLevels.push(3);
    }
    
    saveState();
    updateUI();
    closeModal(document.getElementById('dialog-level-2'));
    playSuccessSound();
  });

  // ==========================================================================
  // 7. LEVEL 3: TEMUKAN SOLUSI DIGITAL (IDEATE) GAMEPLAY
  // ==========================================================================
  
  const l3SelectedSolutions = new Set();
  const l3SubmitBtn = document.getElementById('btn-level-3-submit');

  function setupLevel3Gameplay() {
    l3SelectedSolutions.clear();
    l3SubmitBtn.disabled = true;

    // Reset visually selected cards
    document.querySelectorAll('#dialog-level-3 .solution-card').forEach(card => {
      card.classList.remove('selected');
      card.querySelector('.btn-select-sol').textContent = 'Pilih Ide Ini';
    });
  }

  function resetLevel3Gameplay() {
    setupLevel3Gameplay();
  }

  document.querySelectorAll('#dialog-level-3 .solution-card').forEach(card => {
    card.addEventListener('click', (e) => {
      playClickSound();
      const sid = card.getAttribute('data-sid');
      
      if (l3SelectedSolutions.has(sid)) {
        l3SelectedSolutions.delete(sid);
        card.classList.remove('selected');
        card.querySelector('.btn-select-sol').textContent = 'Pilih Ide Ini';
      } else {
        if (l3SelectedSolutions.size < 2) {
          l3SelectedSolutions.add(sid);
          card.classList.add('selected');
          card.querySelector('.btn-select-sol').textContent = 'Ide Terpilih ✓';
        } else {
          // Exceeded 2 selections. Remove the oldest selection
          const oldest = Array.from(l3SelectedSolutions)[0];
          l3SelectedSolutions.delete(oldest);
          
          const oldestCard = document.querySelector(`#dialog-level-3 .solution-card[data-sid="${oldest}"]`);
          if (oldestCard) {
            oldestCard.classList.remove('selected');
            oldestCard.querySelector('.btn-select-sol').textContent = 'Pilih Ide Ini';
          }
          
          l3SelectedSolutions.add(sid);
          card.classList.add('selected');
          card.querySelector('.btn-select-sol').textContent = 'Ide Terpilih ✓';
        }
      }

      // Check if correct solutions are picked
      // Correct solutions: Option 1 (QR Code Menu) and Option 3 (Kasir Digital)
      if (l3SelectedSolutions.size === 2) {
        if (l3SelectedSolutions.has('1') && l3SelectedSolutions.has('3')) {
          l3SubmitBtn.disabled = false;
          // Spark joy sound
          playTone(880, 'sine', 0.1, 0, 0.1);
        } else {
          l3SubmitBtn.disabled = true;
          // Warn player subtly with low tone
          playTone(220, 'sine', 0.2, 0, 0.1);
        }
      } else {
        l3SubmitBtn.disabled = true;
      }
    });
  });

  // Submit Level 3
  l3SubmitBtn.addEventListener('click', () => {
    const isFirstTime = !state.completedLevels.includes(3);

    if (isFirstTime) {
      state.xp += 250;
      state.completedLevels.push(3);
      state.levelProgress[3] = 60; // Completed level 3 progress 60%
      if (!state.unlockedLevels.includes(4)) {
        state.unlockedLevels.push(4);
      }
      
      // Selesaikan Level 3 membuka lencana pertama: "Empathizer"
      if (!state.badges.includes('empathizer')) {
        state.badges.push('empathizer');
        setTimeout(() => {
          playBadgeUnlockSound();
          alert("🎉 Selamat! Anda telah mendapatkan lencana 'Empathizer' atas pemahaman mendalam Anda pada kebutuhan UMKM!");
        }, 800);
      }
    } else {
      if (!state.unlockedLevels.includes(4)) state.unlockedLevels.push(4);
    }
    
    saveState();
    updateUI();
    closeModal(document.getElementById('dialog-level-3'));
    playSuccessSound();
  });

  // ==========================================================================
  // 8. LEVEL 4: BUAT PROTOTIPE (PROTOTYPE) GAMEPLAY
  // ==========================================================================
  
  const l4SubmitBtn = document.getElementById('btn-level-4-submit');
  const l4Dropzones = document.querySelectorAll('.phone-dropzone');
  const l4ProtoItems = document.querySelectorAll('.proto-item');
  
  let l4SelectedComponent = null;
  let l4Placements = {}; // pos -> comp_id

  const l4Simulations = {
    header: `
      <div class="simulated-header">
        <h4>🍲 Bakso Pak Kumis</h4>
        <span>🟢 Buka</span>
      </div>
    `,
    menu: `
      <div class="simulated-menu">
        <div class="menu-item-row">
          <span>🍜 Bakso Biasa</span>
          <span>Rp 15.000 <button class="btn-plus">+</button></span>
        </div>
        <div class="menu-item-row">
          <span>👑 Bakso Spesial</span>
          <span>Rp 20.000 <button class="btn-plus">+</button></span>
        </div>
        <div class="menu-item-row">
          <span>🥤 Es Teh Manis</span>
          <span>Rp 5.000 <button class="btn-plus">+</button></span>
        </div>
      </div>
    `,
    footer: `
      <div class="simulated-footer">
        <div>
          <span style="font-size:0.6rem;color:#64748b;">Total Pembayaran</span>
          <span class="price">Rp 40.000</span>
        </div>
        <button class="btn-checkout">Bayar (QRIS)</button>
      </div>
    `,
    admin: `
      <div class="simulated-admin">
        <span>📊 Laporan Harian</span>
        <span>|</span>
        <span>⚙️ Pengaturan Menu</span>
      </div>
    `
  };

  function setupLevel4Gameplay() {
    l4SelectedComponent = null;
    l4Placements = {};
    l4SubmitBtn.disabled = true;

    // Reset inventory items visibility
    l4ProtoItems.forEach(item => {
      item.style.opacity = '1';
      item.style.pointerEvents = 'auto';
      item.classList.remove('selected');
    });

    // Reset dropzones to empty state
    l4Dropzones.forEach(zone => {
      const pos = zone.getAttribute('data-pos');
      zone.className = 'phone-dropzone';
      zone.style.height = '';
      if (pos === 'top') zone.innerHTML = `<span class="zone-label">[ Letakkan Header Aplikasi ]</span>`;
      if (pos === 'middle') zone.innerHTML = `<span class="zone-label">[ Letakkan Daftar Menu ]</span>`;
      if (pos === 'bottom') zone.innerHTML = `<span class="zone-label">[ Letakkan Footer Keranjang & Transaksi ]</span>`;
      if (pos === 'settings') zone.innerHTML = `<span class="zone-label">[ Letakkan Menu Laporan Admin ]</span>`;
    });
  }

  function resetLevel4Gameplay() {
    setupLevel4Gameplay();
  }

  // Click interaction selection
  l4ProtoItems.forEach(item => {
    item.addEventListener('click', () => {
      playClickSound();
      l4ProtoItems.forEach(i => i.classList.remove('selected'));
      l4SelectedComponent = item.getAttribute('data-comp');
      item.classList.add('selected');
    });
  });

  // Dropzone click placement
  l4Dropzones.forEach(zone => {
    zone.addEventListener('click', () => {
      if (!l4SelectedComponent) {
        // Warning sound, must select a component first
        playTone(200, 'sine', 0.2, 0, 0.1);
        alert("Silakan pilih komponen di menu sebelah kanan terlebih dahulu!");
        return;
      }

      const expected = zone.getAttribute('data-expected');
      const pos = zone.getAttribute('data-pos');

      if (l4SelectedComponent === expected) {
        playTone(600, 'sine', 0.15, 0, 0.1);
        
        // Correct placement
        l4Placements[pos] = l4SelectedComponent;
        
        // Hide the inventory item
        const invItem = document.querySelector(`.proto-item[data-comp="${l4SelectedComponent}"]`);
        if (invItem) {
          invItem.style.opacity = '0.2';
          invItem.style.pointerEvents = 'none';
        }

        // Render the mockup simulation inside screen dropzone
        zone.classList.add('placed');
        zone.innerHTML = l4Simulations[l4SelectedComponent];
        
        // Remove selection
        l4SelectedComponent = null;
        l4ProtoItems.forEach(i => i.classList.remove('selected'));

        checkLevel4CompletionStatus();
      } else {
        // Wrong placement
        playTone(150, 'sine', 0.25, 0, 0.12);
        zone.classList.add('shake');
        setTimeout(() => zone.classList.remove('shake'), 400);
      }
    });
  });

  function checkLevel4CompletionStatus() {
    const placedCount = Object.keys(l4Placements).length;
    if (placedCount === 4) {
      l4SubmitBtn.disabled = false;
      playTone(880, 'sine', 0.1, 0, 0.1);
    }
  }

  // Submit Level 4
  l4SubmitBtn.addEventListener('click', () => {
    if (state.completedLevels.includes(4)) {
      if (!state.unlockedLevels.includes(5)) state.unlockedLevels.push(5);
      closeModal(document.getElementById('dialog-level-4'));
      updateUI();
      return;
    }

    state.xp += 250;
    state.completedLevels.push(4);
    state.levelProgress[4] = 80; // Completed level 4 progress 80%
    if (!state.unlockedLevels.includes(5)) {
      state.unlockedLevels.push(5);
    }
    
    saveState();
    updateUI();
    closeModal(document.getElementById('dialog-level-4'));
    playSuccessSound();
  });

  // ==========================================================================
  // 9. LEVEL 5: UJI COBA UMKM (TEST) GAMEPLAY
  // ==========================================================================
  
  const l5SubmitBtn = document.getElementById('btn-level-5-submit');
  const l5FeedbackPool = document.getElementById('feedback-pool');
  const l5Quads = {
    like: document.getElementById('quad-like'),
    critic: document.getElementById('quad-critic'),
    question: document.getElementById('quad-question'),
    idea: document.getElementById('quad-idea')
  };

  const l5Statements = [
    { id: 'l5-s1', text: "Tampilan aplikasi sangat bersih dan mudah dibaca oleh saya yang bermata agak rabun.", category: 'like' },
    { id: 'l5-s2', text: "Tombol 'Hapus Menu' letaknya terlalu dekat dengan 'Edit Menu', saya sering salah tekan.", category: 'critic' },
    { id: 'l5-s3', text: "Bagaimana kalau ada pelanggan yang ingin bayar pakai Qris? Apakah sistem bisa mencatatnya?", category: 'question' },
    { id: 'l5-s4', text: "Akan sangat bagus jika kita menambahkan fitur 'Diskon Hari Jumat' secara otomatis di aplikasi.", category: 'idea' }
  ];

  let l5Allocations = {}; // id -> destination quadrant ('like', 'critic', 'question', 'idea')

  function setupLevel5Gameplay() {
    l5Allocations = {};
    l5SubmitBtn.disabled = true;
    renderFeedbackGameplay();
  }

  function resetLevel5Gameplay() {
    setupLevel5Gameplay();
  }

  function renderFeedbackGameplay() {
    // Clear all pools
    l5FeedbackPool.innerHTML = '';
    Object.values(l5Quads).forEach(q => q.innerHTML = '');

    l5Statements.forEach(stmt => {
      const card = document.createElement('div');
      card.id = stmt.id;
      card.className = 'feedback-statement-card';
      card.textContent = stmt.text;

      const currentDest = l5Allocations[stmt.id];
      if (currentDest) {
        l5Quads[currentDest].appendChild(card);
      } else {
        l5FeedbackPool.appendChild(card);
      }

      // Interaction handler
      card.addEventListener('click', () => {
        playClickSound();
        moveFeedbackStatement(stmt.id);
      });
    });

    checkLevel5CompletionStatus();
  }

  function moveFeedbackStatement(id) {
    const current = l5Allocations[id];
    if (!current) {
      // Pool -> Likes
      l5Allocations[id] = 'like';
    } else if (current === 'like') {
      // Likes -> Critic
      l5Allocations[id] = 'critic';
    } else if (current === 'critic') {
      // Critic -> Question
      l5Allocations[id] = 'question';
    } else if (current === 'question') {
      // Question -> Idea
      l5Allocations[id] = 'idea';
    } else if (current === 'idea') {
      // Idea -> Pool
      delete l5Allocations[id];
    }
    renderFeedbackGameplay();
  }

  function checkLevel5CompletionStatus() {
    const allocatedCount = Object.keys(l5Allocations).length;
    if (allocatedCount === 4) {
      // Verify correct allocations
      let isCorrect = true;
      l5Statements.forEach(stmt => {
        if (l5Allocations[stmt.id] !== stmt.category) {
          isCorrect = false;
        }
      });

      if (isCorrect) {
        l5SubmitBtn.disabled = false;
        playTone(880, 'sine', 0.1, 0, 0.1);
      } else {
        l5SubmitBtn.disabled = true;
      }
    } else {
      l5SubmitBtn.disabled = true;
    }
  }

  // Submit Level 5 - Complete Game!
  l5SubmitBtn.addEventListener('click', () => {
    const isFirstTime = !state.completedLevels.includes(5);

    if (isFirstTime) {
      state.xp += 250;
      state.completedLevels.push(5);
      state.levelProgress[5] = 100; // Completed level 5 progress 100%
      
      // Selesaikan Level 5 membuka lencana kedua: "Innovator"
      if (!state.badges.includes('innovator')) {
        state.badges.push('innovator');
      }
    }

    saveState();
    updateUI();
    closeModal(document.getElementById('dialog-level-5'));

    // Open Victory Dialog
    setTimeout(() => {
      openModal('dialog-victory');
      playVictorySound();
    }, 500);
  });

  // Dynamic name updating on certificate
  const nameInput = document.getElementById('input-player-name');
  const certNameDisplay = document.querySelector('.player-cert-name');
  if (nameInput && certNameDisplay) {
    nameInput.addEventListener('input', (e) => {
      certNameDisplay.textContent = e.target.value || "Siswa KIK Hebat";
    });
  }

  // Print/Download Certificate as PDF
  const downloadBtn = document.getElementById('btn-download-cert');
  if (downloadBtn) {
    downloadBtn.addEventListener('click', () => {
      playClickSound();
      window.print();
    });
  }

  // Share achievements
  document.getElementById('btn-share').addEventListener('click', () => {
    playClickSound();
    const shareText = `Saya baru saja menyelesaikan KIK DIGITAL CHAMPION: Inovasi UMKM! Saya berhasil mendigitalisasi Warung Bakso Pak Kumis menggunakan alur Design Thinking, mengumpulkan 1250 XP dan meraih Lencana Empathizer & Innovator! 🚀🎓`;
    
    navigator.clipboard.writeText(shareText).then(() => {
      alert("Pencapaian berhasil disalin ke papan klip! Siap dibagikan ke WhatsApp atau Google Classroom! 📢");
    }).catch(err => {
      alert(shareText); // Fallback display
    });
  });

  // ==========================================================================
  // 10. INITIALIZE GAME RUN
  // ==========================================================================
  loadState();

});
