// Global state
let chess; // chess.js instance
let currentOrientation = 'white';
let pendingPromotion = null; // {from, to, color}
let selectedSquare = null;
let moveCount = 0;
let captureCount = 0;
let animationInProgress = false;

// Performance optimization variables
let rafId = null;
let lastFrameTime = 0;
const targetFPS = 60;
const frameInterval = 1000 / targetFPS;

const pieceToUnicode = {
  // use filled (black-style) glyphs for both colors so white-side can be colored solid brown
  'p': '♟', 'r': '♜', 'n': '♞', 'b': '♝', 'q': '♛', 'k': '♚',
  'P': '♟', 'R': '♜', 'N': '♞', 'B': '♝', 'Q': '♛', 'K': '♚'
};

const statusEl = document.getElementById('status');
const moveListEl = document.getElementById('moveList');
const fenInputEl = document.getElementById('fenInput');
const turnPieceEl = document.getElementById('turnPiece');
const turnTextEl = document.getElementById('turnText');
const moveCountEl = document.getElementById('moveCount');
const captureCountEl = document.getElementById('captureCount');
const particleSystemEl = document.getElementById('particleSystem');

// Performance optimized render function
function optimizedRender(callback) {
  if (rafId) {
    cancelAnimationFrame(rafId);
  }
  
  rafId = requestAnimationFrame((currentTime) => {
    if (currentTime - lastFrameTime >= frameInterval) {
      callback();
      lastFrameTime = currentTime;
    }
  });
}

// Debounce function for performance
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

function initGame() {
  chess = new Chess();
  moveCount = 0;
  captureCount = 0;
  
  // Use optimized render for initial setup
  optimizedRender(() => {
    renderBoard();
    updateStatus();
    renderMoves();
    updateStats();
  });
  
  createFloatingParticles();
}

function renderBoard() {
  const boardEl = document.getElementById('board');
  
  // Use DocumentFragment for better performance
  const fragment = document.createDocumentFragment();
  
  // Build ranks depending on orientation
  const files = ['a','b','c','d','e','f','g','h'];
  const ranks = currentOrientation === 'white' ? [8,7,6,5,4,3,2,1] : [1,2,3,4,5,6,7,8];
  const filesOrder = currentOrientation === 'white' ? files : [...files].reverse();

  for (const r of ranks) {
    for (const f of filesOrder) {
      const square = `${f}${r}`;
      const piece = chess.get(square);
      const isLight = ((files.indexOf(f) + r) % 2) === 0;
      const div = document.createElement('div');
      div.className = `square ${isLight ? 'sq-light' : 'sq-dark'}`;
      div.dataset.square = square;
      
      // Enable GPU acceleration for each square
      div.style.transform = 'translateZ(0)';
      div.style.willChange = 'transform';
      
      if (piece) {
        const span = document.createElement('span');
        const isKing = piece.type === 'k';
        const isChecked = isKing && chess.in_check() && ((piece.color === 'w' && chess.turn() === 'w') || (piece.color === 'b' && chess.turn() === 'b'));
        span.className = `piece ${piece.color === 'w' ? 'piece-w' : 'piece-b'} ${isChecked ? 'piece-king-check' : ''}`.trim();
        span.textContent = pieceToUnicode[piece.color === 'w' ? piece.type.toUpperCase() : piece.type];
        
        // Add piece type data attribute for CSS targeting
        span.setAttribute('data-piece-type', piece.type === 'p' ? 'pawn' : piece.type);
        
        // Enable GPU acceleration for each piece
        span.style.transform = 'translateZ(0)';
        span.style.willChange = 'transform';
        
        // Add promotion-ready class for pawns close to promotion
        if (piece.type === 'p') {
          const isPawnNearPromotion = (piece.color === 'w' && r === 7) || (piece.color === 'b' && r === 2);
          if (isPawnNearPromotion) {
            span.classList.add('promotion-ready');
          }
        }
        
        div.appendChild(span);
        
        // Add piece entrance animation with GPU acceleration
        span.style.animation = 'pieceEntrance 0.5s cubic-bezier(0.4, 0, 0.2, 1)';
      }

      // Coordinates labels on outer ranks/files
      const isBottomRank = (currentOrientation === 'white' ? r === 1 : r === 8);
      const isLeftFile = (currentOrientation === 'white' ? f === 'a' : f === 'h');
      if (isBottomRank) {
        const label = document.createElement('span');
        label.className = 'coord-file';
        label.textContent = f;
        label.style.transform = 'translateZ(0)';
        label.style.willChange = 'transform';
        div.appendChild(label);
      }
      if (isLeftFile) {
        const label = document.createElement('span');
        label.className = 'coord-rank';
        label.textContent = r;
        label.style.transform = 'translateZ(0)';
        label.style.willChange = 'transform';
        div.appendChild(label);
      }
      
      div.addEventListener('click', () => onSquareClick(square), { passive: true });
      fragment.appendChild(div);
    }
  }
  
  // Clear and append all at once for better performance
  boardEl.innerHTML = '';
  boardEl.appendChild(fragment);
}

function animateMove(fromSquare, toSquare, callback) {
  if (animationInProgress) return;
  animationInProgress = true;
  
  const fromEl = document.querySelector(`#board .square[data-square="${fromSquare}"]`);
  const toEl = document.querySelector(`#board .square[data-square="${toSquare}"]`);
  const pieceEl = fromEl.querySelector('.piece');
  
  if (!pieceEl || !toEl) {
    animationInProgress = false;
    if (callback) callback();
    return;
  }
  
  // Create moving piece clone with GPU acceleration
  const movingPiece = pieceEl.cloneNode(true);
  movingPiece.style.position = 'fixed';
  movingPiece.style.zIndex = '1000';
  movingPiece.style.pointerEvents = 'none';
  movingPiece.style.fontSize = pieceEl.style.fontSize || getComputedStyle(pieceEl).fontSize;
  movingPiece.style.transform = 'translateZ(0)';
  movingPiece.style.willChange = 'transform';
  
  // Get positions
  const fromRect = fromEl.getBoundingClientRect();
  const toRect = toEl.getBoundingClientRect();
  
  // Set initial position
  movingPiece.style.left = fromRect.left + fromRect.width / 2 - 20 + 'px';
  movingPiece.style.top = fromRect.top + fromRect.height / 2 - 20 + 'px';
  movingPiece.style.transform = 'translate(-50%, -50%) scale(1.2) translateZ(0)';
  
  document.body.appendChild(movingPiece);
  
  // Hide original piece smoothly
  pieceEl.style.transition = 'opacity 0.1s ease';
  pieceEl.style.opacity = '0';
  
  // Create particle trail
  createMoveParticles(fromRect, toRect);
  
  // Animate movement with optimized timing
  optimizedRender(() => {
    movingPiece.style.transition = 'all 0.6s cubic-bezier(0.4, 0, 0.2, 1)';
    movingPiece.style.left = toRect.left + toRect.width / 2 - 20 + 'px';
    movingPiece.style.top = toRect.top + toRect.height / 2 - 20 + 'px';
    movingPiece.style.transform = 'translate(-50%, -50%) scale(1) rotateY(360deg) translateZ(0)';
    
    setTimeout(() => {
      // Update only the affected squares instead of full board refresh
      updateSquareAfterMove(fromSquare, toSquare);
      
      if (document.body.contains(movingPiece)) {
        document.body.removeChild(movingPiece);
      }
      animationInProgress = false;
      if (callback) callback();
    }, 600);
  });
}

// Fixed function to update only affected squares
function updateSquareAfterMove(fromSquare, toSquare) {
  const fromEl = document.querySelector(`#board .square[data-square="${fromSquare}"]`);
  const toEl = document.querySelector(`#board .square[data-square="${toSquare}"]`);
  
  if (!fromEl || !toEl) return;
  
  // Clear the from square
  const fromPiece = fromEl.querySelector('.piece');
  if (fromPiece) {
    fromPiece.remove();
  }
  
  // Clear any existing piece on the to square (for captures)
  const existingPiece = toEl.querySelector('.piece');
  if (existingPiece) {
    existingPiece.remove();
  }
  
  // Get the current piece from chess.js state
  const piece = chess.get(toSquare);
  if (piece) {
    const span = document.createElement('span');
    const isKing = piece.type === 'k';
    const isChecked = isKing && chess.in_check() && chess.turn() === piece.color;
    span.className = `piece ${piece.color === 'w' ? 'piece-w' : 'piece-b'} ${isChecked ? 'piece-king-check' : ''}`.trim();
    span.textContent = pieceToUnicode[piece.color === 'w' ? piece.type.toUpperCase() : piece.type];
    
    // Add piece type data attribute for CSS targeting
    span.setAttribute('data-piece-type', piece.type === 'p' ? 'pawn' : piece.type);
    
    // Enable GPU acceleration for each piece
    span.style.transform = 'translateZ(0)';
    span.style.willChange = 'transform';
    
    // Add promotion-ready class for pawns close to promotion
    if (piece.type === 'p') {
      const rank = parseInt(toSquare[1]);
      const isPawnNearPromotion = (piece.color === 'w' && rank === 7) || (piece.color === 'b' && rank === 2);
      if (isPawnNearPromotion) {
        span.classList.add('promotion-ready');
      }
    }
    
    // Add piece immediately without animation to prevent vanishing
    toEl.appendChild(span);
    
    // Then apply smooth entrance effect
    span.style.opacity = '0';
    span.style.transform = 'scale(0.8) translateZ(0)';
    
    // Use a small delay to ensure DOM update
    setTimeout(() => {
      span.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
      span.style.opacity = '1';
      span.style.transform = 'scale(1) translateZ(0)';
    }, 50);
  }
  
  // Update king check status for all kings on the board
  updateKingCheckStatus();
}

function updateKingCheckStatus() {
  const allPieces = document.querySelectorAll('.piece');
  allPieces.forEach(pieceEl => {
    const square = pieceEl.parentElement.dataset.square;
    const piece = chess.get(square);
    
    if (piece && piece.type === 'k') {
      const isChecked = chess.in_check() && chess.turn() === piece.color;
      if (isChecked) {
        pieceEl.classList.add('piece-king-check');
      } else {
        pieceEl.classList.remove('piece-king-check');
      }
    }
  });
}

function updateAfterMove(move) {
  moveCount++;
  if (move.captured) {
    captureCount++;
    createCaptureEffect(move.to);
  }
  
  // Animate the move with selective updates (no full board refresh)
  animateMove(move.from, move.to, () => {
    // Only update UI elements, not the entire board
    optimizedRender(() => {
      renderMoves();
      updateStatus();
      updateStats();
    });
  });
}

function createMoveParticles(fromRect, toRect) {
  const particleCount = 8;
  const deltaX = toRect.left - fromRect.left;
  const deltaY = toRect.top - fromRect.top;
  
  for (let i = 0; i < particleCount; i++) {
    setTimeout(() => {
      const particle = document.createElement('div');
      particle.className = 'particle';
      particle.style.left = fromRect.left + fromRect.width / 2 + 'px';
      particle.style.top = fromRect.top + fromRect.height / 2 + 'px';
      particle.style.background = `hsl(${180 + Math.random() * 60}, 70%, 60%)`;
      particle.style.transform = 'translateZ(0)';
      particle.style.willChange = 'transform';
      
      particleSystemEl.appendChild(particle);
      
      // Animate particle with GPU acceleration
      optimizedRender(() => {
        const randomOffset = (Math.random() - 0.5) * 100;
        particle.style.transform = `translate(${deltaX + randomOffset}px, ${deltaY + randomOffset}px) scale(0) translateZ(0)`;
        particle.style.opacity = '0';
      });
      
      setTimeout(() => {
        if (particle.parentNode) {
          particle.parentNode.removeChild(particle);
        }
      }, 2000);
    }, i * 50);
  }
}

// Optimized floating particles with better performance
function createFloatingParticles() {
  const createParticle = () => {
    if (Math.random() < 0.3) {
      const particle = document.createElement('div');
      particle.style.position = 'fixed';
      particle.style.width = '2px';
      particle.style.height = '2px';
      particle.style.background = 'var(--accent-primary)';
      particle.style.borderRadius = '50%';
      particle.style.left = Math.random() * window.innerWidth + 'px';
      particle.style.top = window.innerHeight + 'px';
      particle.style.pointerEvents = 'none';
      particle.style.zIndex = '-1';
      particle.style.opacity = '0.6';
      particle.style.transform = 'translateZ(0)';
      particle.style.willChange = 'transform';
      
      document.body.appendChild(particle);
      
      const duration = 3000 + Math.random() * 2000;
      particle.style.transition = `all ${duration}ms linear`;
      
      optimizedRender(() => {
        particle.style.top = '-10px';
        particle.style.opacity = '0';
        particle.style.transform = `translateX(${(Math.random() - 0.5) * 100}px) translateZ(0)`;
      });
      
      setTimeout(() => {
        if (particle.parentNode) {
          particle.parentNode.removeChild(particle);
        }
      }, duration);
    }
  };
  
  // Use optimized interval for particle creation
  setInterval(createParticle, 500);
}

function createCaptureEffect(square) {
  const squareEl = document.querySelector(`#board .square[data-square="${square}"]`);
  if (!squareEl) return;
  
  const rect = squareEl.getBoundingClientRect();
  const explosionParticles = 12;
  
  for (let i = 0; i < explosionParticles; i++) {
    const particle = document.createElement('div');
    particle.style.position = 'fixed';
    particle.style.width = '6px';
    particle.style.height = '6px';
    particle.style.background = 'var(--danger)';
    particle.style.borderRadius = '50%';
    particle.style.left = rect.left + rect.width / 2 + 'px';
    particle.style.top = rect.top + rect.height / 2 + 'px';
    particle.style.pointerEvents = 'none';
    particle.style.zIndex = '999';
    particle.style.transform = 'translateZ(0)';
    particle.style.willChange = 'transform';
    
    document.body.appendChild(particle);
    
    const angle = (i / explosionParticles) * Math.PI * 2;
    const distance = 50 + Math.random() * 30;
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance;
    
    particle.style.transition = 'all 0.8s cubic-bezier(0.4, 0, 0.2, 1)';
    
    optimizedRender(() => {
      particle.style.transform = `translate(${x}px, ${y}px) scale(0) translateZ(0)`;
      particle.style.opacity = '0';
    });
    
    setTimeout(() => {
      if (particle.parentNode) {
        particle.parentNode.removeChild(particle);
      }
    }, 800);
  }
}

// Debounced update functions for better performance
const debouncedUpdateStatus = debounce(updateStatus, 16); // ~60fps
const debouncedUpdateStats = debounce(updateStats, 16);
const debouncedRenderMoves = debounce(renderMoves, 16);

function updateStatus() {
  let status = '';
  const moveColor = chess.turn() === 'w' ? 'White' : 'Black';
  const turnPiece = chess.turn() === 'w' ? '♔' : '♚';
  
  if (chess.in_checkmate()) {
    status = `🏆 Game over! ${chess.turn() === 'w' ? 'Black' : 'White'} wins by checkmate!`;
    turnTextEl.textContent = 'Game Over';
    turnPieceEl.textContent = '🏆';
  } else if (chess.in_draw()) {
    status = '🤝 Game drawn by stalemate, repetition, or insufficient material.';
    turnTextEl.textContent = 'Draw';
    turnPieceEl.textContent = '🤝';
  } else {
    status = `${moveColor} to move`;
    if (chess.in_check()) {
      status += ` - ⚠️ ${moveColor} is in check!`;
    }
    turnTextEl.textContent = `${moveColor} to move`;
    turnPieceEl.textContent = turnPiece;
  }

  statusEl.textContent = status;
}

function updateStats() {
  moveCountEl.textContent = moveCount;
  captureCountEl.textContent = captureCount;
}

function renderMoves() {
  const history = chess.history({ verbose: true });
  
  // Use DocumentFragment for better performance
  const fragment = document.createDocumentFragment();
  
  for (let i = 0; i < history.length; i += 2) {
    const moveNumber = Math.floor(i / 2) + 1;
    const whiteMove = history[i];
    const blackMove = history[i + 1];
    const li = document.createElement('li');
    
    let moveText = `<strong>${moveNumber}.</strong> `;
    if (whiteMove) {
      moveText += `<span class="white-move">${whiteMove.san}</span>`;
    }
    if (blackMove) {
      moveText += ` <span class="black-move">${blackMove.san}</span>`;
    }
    
    li.innerHTML = moveText;
    li.style.animation = 'slideInRight 0.3s ease';
    li.style.transform = 'translateZ(0)';
    li.style.willChange = 'transform';
    fragment.appendChild(li);
  }
  
  // Clear and append all at once
  moveListEl.innerHTML = '';
  moveListEl.appendChild(fragment);
  
  // Auto-scroll to bottom with smooth behavior
  moveListEl.scrollTop = moveListEl.scrollHeight;
}

function clearSquareHighlights() {
  document.querySelectorAll('#board .square').forEach(el => {
    el.classList.remove('sq-highlight');
    el.classList.remove('sq-move');
  });
}

function highlightSquares(squares) {
  for (const sq of squares) {
    const el = document.querySelector(`#board .square[data-square="${sq}"]`);
    if (el) {
      el.classList.add('sq-move');
      // Add ripple effect
      createRippleEffect(el);
    }
  }
}

function createRippleEffect(element) {
  const ripple = document.createElement('div');
  ripple.style.position = 'absolute';
  ripple.style.top = '50%';
  ripple.style.left = '50%';
  ripple.style.width = '0';
  ripple.style.height = '0';
  ripple.style.background = 'rgba(100, 255, 218, 0.3)';
  ripple.style.borderRadius = '50%';
  ripple.style.transform = 'translate(-50%, -50%)';
  ripple.style.pointerEvents = 'none';
  ripple.style.zIndex = '1';
  
  element.style.position = 'relative';
  element.appendChild(ripple);
  
  requestAnimationFrame(() => {
    ripple.style.transition = 'all 0.6s ease-out';
    ripple.style.width = '100%';
    ripple.style.height = '100%';
    ripple.style.opacity = '0';
  });
  
  setTimeout(() => {
    if (ripple.parentNode) {
      ripple.parentNode.removeChild(ripple);
    }
  }, 600);
}

function onSquareClick(square) {
  if (chess.game_over() || animationInProgress) return;

  if (!selectedSquare) {
    const piece = chess.get(square);
    if (!piece || (piece.color === 'w' ? 'w' : 'b') !== chess.turn()) return;
    
    selectedSquare = square;
    clearSquareHighlights();
    const moves = chess.moves({ square, verbose: true }).map(m => m.to);
    const fromEl = document.querySelector(`#board .square[data-square="${square}"]`);
    if (fromEl) {
      fromEl.classList.add('sq-highlight');
      // Add selection pulse
      fromEl.style.animation = 'selectionPulse 1s infinite alternate';
    }
    highlightSquares(moves);
  } else {
    const legalMoves = chess.moves({ verbose: true }).filter(m => m.from === selectedSquare && m.to === square);
    const isPromotionMove = legalMoves.some(m => m.flags.includes('p'));
    
    if (isPromotionMove) {
      pendingPromotion = { from: selectedSquare, to: square, color: chess.turn() };
      showPromotion();
      return;
    }
    
    const move = chess.move({ from: selectedSquare, to: square, promotion: 'q' });
    selectedSquare = null;
    clearSquareHighlights();
    
    // Remove selection animation
    document.querySelectorAll('#board .square').forEach(el => {
      el.style.animation = '';
    });
    
    if (move) {
      updateAfterMove(move);
    }
  }
}

function showPromotion() {
  const modal = document.getElementById('promotionModal');
  modal.classList.remove('hidden');
  modal.style.animation = 'fadeIn 0.3s ease';
}

function hidePromotion() {
  const modal = document.getElementById('promotionModal');
  modal.style.animation = 'fadeOut 0.3s ease';
  setTimeout(() => {
    modal.classList.add('hidden');
  }, 300);
}

function makePromotion(piece) {
  if (!pendingPromotion) return;
  const move = chess.move({ from: pendingPromotion.from, to: pendingPromotion.to, promotion: piece });
  pendingPromotion = null;
  hidePromotion();
  
  // Remove selection animation
  document.querySelectorAll('#board .square').forEach(el => {
    el.style.animation = '';
  });
  
  if (move) updateAfterMove(move);
}

// Enhanced Controls
document.getElementById('newGameBtn').addEventListener('click', () => {
  // Add button press animation
  const btn = document.getElementById('newGameBtn');
  btn.style.transform = 'scale(0.95)';
  setTimeout(() => btn.style.transform = '', 150);
  
  chess.reset();
  selectedSquare = null;
  moveCount = 0;
  captureCount = 0;
  clearSquareHighlights();
  
  // Smooth board reset without jarring refresh
  const boardEl = document.getElementById('board');
  boardEl.style.transition = 'opacity 0.3s ease';
  boardEl.style.opacity = '0.7';
  
  setTimeout(() => {
    renderBoard();
    renderMoves();
    updateStatus();
    updateStats();
    
    // Fade back in
    boardEl.style.opacity = '1';
    setTimeout(() => {
      boardEl.style.transition = '';
    }, 300);
  }, 150);
});

document.getElementById('undoBtn').addEventListener('click', () => {
  if (moveCount > 0) {
    const lastMove = chess.history({ verbose: true }).pop();
    chess.undo();
    moveCount = Math.max(0, moveCount - 1);
    
    if (lastMove && lastMove.captured) {
      captureCount = Math.max(0, captureCount - 1);
    }
    
    // Smooth undo animation
    if (lastMove) {
      const fromEl = document.querySelector(`#board .square[data-square="${lastMove.to}"]`);
      const toEl = document.querySelector(`#board .square[data-square="${lastMove.from}"]`);
      
      if (fromEl && toEl) {
        const pieceEl = fromEl.querySelector('.piece');
        if (pieceEl) {
          // Animate piece back
          pieceEl.style.transition = 'all 0.4s cubic-bezier(0.4, 0, 0.2, 1)';
          pieceEl.style.transform = 'scale(0.8) translateZ(0)';
          pieceEl.style.opacity = '0.5';
          
          setTimeout(() => {
            updateSquareAfterMove(lastMove.to, lastMove.from);
            
            // If there was a captured piece, restore it
            if (lastMove.captured) {
              const capturedSquare = lastMove.to;
              const capturedEl = document.querySelector(`#board .square[data-square="${capturedSquare}"]`);
              const capturedPiece = chess.get(capturedSquare);
              
              if (capturedPiece && capturedEl) {
                const span = document.createElement('span');
                span.className = `piece ${capturedPiece.color === 'w' ? 'piece-w' : 'piece-b'}`;
                span.textContent = pieceToUnicode[capturedPiece.color === 'w' ? capturedPiece.type.toUpperCase() : capturedPiece.type];
                span.setAttribute('data-piece-type', capturedPiece.type === 'p' ? 'pawn' : capturedPiece.type);
                span.style.transform = 'translateZ(0)';
                span.style.willChange = 'transform';
                span.style.opacity = '0';
                span.style.transform = 'scale(0.5) translateZ(0)';
                
                capturedEl.appendChild(span);
                
                optimizedRender(() => {
                  span.style.transition = 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)';
                  span.style.opacity = '1';
                  span.style.transform = 'scale(1) translateZ(0)';
                });
              }
            }
            
            renderMoves();
            updateStatus();
            updateStats();
          }, 200);
        }
      }
    } else {
      // Fallback for complex undo scenarios
      renderBoard();
      renderMoves();
      updateStatus();
      updateStats();
    }
  }
});

document.getElementById('flipBtn').addEventListener('click', () => {
  currentOrientation = currentOrientation === 'white' ? 'black' : 'white';
  const boardEl = document.getElementById('board');
  
  // Smooth flip animation
  boardEl.style.transition = 'transform 0.6s cubic-bezier(0.4, 0, 0.2, 1)';
  boardEl.style.transform = 'rotateY(90deg) translateZ(0)';
  
  setTimeout(() => {
    renderBoard();
    boardEl.style.transform = 'rotateY(-90deg) translateZ(0)';
    
    setTimeout(() => {
      boardEl.style.transform = 'rotateY(0deg) translateZ(0)';
      setTimeout(() => {
        boardEl.style.transition = '';
      }, 600);
    }, 50);
  }, 300);
});

document.getElementById('copyFenBtn').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(chess.fen());
    statusEl.textContent = '📋 FEN copied to clipboard!';
    setTimeout(() => updateStatus(), 2000);
  } catch (e) {
    statusEl.textContent = '❌ Copy failed';
    setTimeout(() => updateStatus(), 2000);
  }
});

document.getElementById('loadFenBtn').addEventListener('click', () => {
  const fen = fenInputEl.value.trim();
  if (!fen) return;
  const ok = chess.load(fen);
  if (ok) {
    // Reset counters (would need better tracking for accurate counts)
    moveCount = chess.history().length;
    captureCount = 0; // Approximate
    renderBoard();
    renderMoves();
    updateStatus();
    updateStats();
    fenInputEl.value = '';
    statusEl.textContent = '✅ FEN loaded successfully!';
    setTimeout(() => updateStatus(), 2000);
  } else {
    statusEl.textContent = '❌ Invalid FEN notation';
    setTimeout(() => updateStatus(), 2000);
  }
});

document.querySelectorAll('#promotionModal [data-piece]').forEach(btn => {
  btn.addEventListener('click', () => makePromotion(btn.dataset.piece));
});

// Close modal when clicking backdrop
document.querySelector('.modal-backdrop')?.addEventListener('click', hidePromotion);

// Add CSS animations dynamically
const style = document.createElement('style');
style.textContent = `
  @keyframes pieceEntrance {
    from { transform: scale(0) rotateY(180deg); opacity: 0; }
    to { transform: scale(1) rotateY(0deg); opacity: 1; }
  }
  
  @keyframes selectionPulse {
    0% { box-shadow: 0 0 20px var(--glow-primary); }
    100% { box-shadow: 0 0 30px var(--glow-primary), 0 0 40px var(--glow-primary); }
  }
  
  @keyframes boardReset {
    0% { transform: scale(1) rotateY(0deg); }
    50% { transform: scale(0.95) rotateY(5deg); }
    100% { transform: scale(1) rotateY(0deg); }
  }
  
  @keyframes boardFlip {
    0% { transform: rotateY(0deg); }
    50% { transform: rotateY(90deg); }
    100% { transform: rotateY(0deg); }
  }
  
  @keyframes slideInRight {
    from { transform: translateX(20px); opacity: 0; }
    to { transform: translateX(0); opacity: 1; }
  }
  
  @keyframes fadeOut {
    from { opacity: 1; }
    to { opacity: 0; }
  }
  
  .white-move { color: var(--accent-primary); }
  .black-move { color: var(--text-secondary); }
`;
document.head.appendChild(style);

// Initialize
window.addEventListener('load', async () => {
  if (typeof window.Chess === 'undefined') {
    statusEl.textContent = '⏳ Loading chess engine...';
    try {
      await loadChessLibraryFallback();
    } catch (e) {
      statusEl.textContent = '❌ Failed to load chess engine.';
      return;
    }
  }
  initGame();
});

function loadScript(url) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = url;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error('load failed'));
    document.head.appendChild(s);
  });
}

async function loadChessLibraryFallback() {
  const cdns = [
    'https://cdn.jsdelivr.net/npm/chess.js@0.13.4/chess.min.js',
    'https://unpkg.com/chess.js@0.13.4/chess.min.js'
  ];
  for (const url of cdns) {
    try {
      await loadScript(url);
      if (typeof window.Chess !== 'undefined') return;
    } catch {
      // try next
    }
  }
  throw new Error('All chess.js sources failed');
}
