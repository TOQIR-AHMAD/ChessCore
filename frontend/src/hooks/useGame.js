import { useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { getSocket } from '../services/socketService.js';
import { useGameStore } from '../store/gameStore.js';
import { useAuthStore } from '../store/authStore.js';
import { useSound } from './useSound.js';

export function useGame(gameId) {
  const socket = getSocket();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { play } = useSound();
  const {
    game, chess, applyMove, updateClock, setGameOver, setDrawOffer,
    playerColor, isSpectator, drawOffer, isGameActive,
  } = useGameStore();

  useEffect(() => {
    if (!socket || !gameId) return;

    socket.emit('join_game', { gameId });

    const handleMoveMade = (data) => {
      applyMove(data);
      if (data.clock) updateClock(data.clock);

      // Sound
      if (data.move?.san?.includes('x')) play('capture');
      else if (data.move?.san?.includes('O-O')) play('castle');
      else play('move');

      if (data.isCheck) play('check');
    };

    const handleClockSync = (clockData) => {
      updateClock(clockData);
    };

    const handleGameOver = (data) => {
      play('gameEnd');
      setGameOver(data);

      const resultMsg = data.result === 'draw'
        ? 'Game drawn!'
        : `${data.result === playerColor ? 'You win!' : 'You lose!'} (${data.reason})`;
      toast(resultMsg, { duration: 6000, icon: data.result === playerColor ? '🏆' : '💀' });
    };

    const handleDrawOffered = ({ byUserId }) => {
      if (byUserId !== user?.id) {
        setDrawOffer(byUserId);
        toast('Opponent offers a draw', { icon: '🤝', duration: 10000 });
      }
    };

    const handleDrawDeclined = () => {
      toast('Draw offer declined', { icon: '❌' });
    };

    const handleMoveError = ({ error }) => {
      play('illegal');
      toast.error(error || 'Illegal move');
    };

    socket.on('move_made', handleMoveMade);
    socket.on('clock_sync', handleClockSync);
    socket.on('game_over', handleGameOver);
    socket.on('draw_offered', handleDrawOffered);
    socket.on('draw_declined', handleDrawDeclined);
    socket.on('move_error', handleMoveError);

    return () => {
      socket.off('move_made', handleMoveMade);
      socket.off('clock_sync', handleClockSync);
      socket.off('game_over', handleGameOver);
      socket.off('draw_offered', handleDrawOffered);
      socket.off('draw_declined', handleDrawDeclined);
      socket.off('move_error', handleMoveError);
      socket.emit('leave_game', { gameId });
    };
  }, [socket, gameId]);

  const makeMove = useCallback((san, timeTaken) => {
    if (!socket) return;
    if (isSpectator) {
      toast.error('Spectators cannot move');
      return;
    }
    if (!isGameActive) {
      toast.error('The game has ended');
      return;
    }
    socket.emit('make_move', { gameId, san, timeTaken });
  }, [socket, gameId, isGameActive, isSpectator]);

  const resign = useCallback(() => {
    if (!socket || !isGameActive || isSpectator) return;
    socket.emit('resign', { gameId });
  }, [socket, gameId, isGameActive, isSpectator]);

  const offerDraw = useCallback(() => {
    if (!socket || !isGameActive || isSpectator) return;
    socket.emit('offer_draw', { gameId });
    toast('Draw offer sent', { icon: '🤝' });
  }, [socket, gameId, isGameActive, isSpectator]);

  const acceptDraw = useCallback(() => {
    if (!socket) return;
    socket.emit('accept_draw', { gameId });
    setDrawOffer(null);
  }, [socket, gameId]);

  const declineDraw = useCallback(() => {
    if (!socket) return;
    socket.emit('decline_draw', { gameId });
    setDrawOffer(null);
  }, [socket, gameId]);

  return { makeMove, resign, offerDraw, acceptDraw, declineDraw, drawOffer };
}
