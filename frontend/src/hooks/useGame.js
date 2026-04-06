import { useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { getSocket } from '../services/socketService.js';
import { useGameStore } from '../store/gameStore.js';
import { useAuthStore } from '../store/authStore.js';
import { useSound } from './useSound.js';

export function useGame(gameId) {
  const socket = getSocket();
  const { user } = useAuthStore();
  const { play } = useSound();
  const {
    applyMove,
    updateClock,
    setGameOver,
    setDrawOffer,
    playerColor,
    isSpectator,
    drawOffer,
    isGameActive,
  } = useGameStore();

  useEffect(() => {
    if (!socket || !gameId) return;

    socket.emit('join_game', { gameId });

    const handleMoveMade = (data) => {
      applyMove(data);
      if (data.clock) updateClock(data.clock);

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

      const message = data.result === 'draw'
        ? `Game drawn by ${data.reason || 'agreement'}`
        : `${data.result === playerColor ? 'You won' : 'You lost'} by ${data.reason || 'result'}`;

      if (data.result === 'draw') {
        toast(message, { duration: 7000 });
      } else if (data.result === playerColor) {
        toast.success(message, { duration: 7000 });
      } else {
        toast.error(message, { duration: 7000 });
      }
    };

    const handleDrawOffered = ({ byUserId }) => {
      if (byUserId !== user?.id) {
        setDrawOffer(byUserId);
        toast('Opponent offers a draw', { duration: 10000 });
      }
    };

    const handleDrawDeclined = () => {
      toast('Draw offer declined');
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
  }, [socket, gameId, applyMove, updateClock, play, setGameOver, playerColor, user?.id, setDrawOffer]);

  const makeMove = useCallback((san, timeTaken) => {
    if (!socket || !isGameActive || isSpectator) return;
    socket.emit('make_move', { gameId, san, timeTaken });
  }, [socket, gameId, isGameActive, isSpectator]);

  const resign = useCallback(() => {
    if (!socket || !isGameActive || isSpectator) return;
    socket.emit('resign', { gameId });
  }, [socket, gameId, isGameActive, isSpectator]);

  const offerDraw = useCallback(() => {
    if (!socket || !isGameActive || isSpectator) return;
    socket.emit('offer_draw', { gameId });
    toast.success('Draw offer sent');
  }, [socket, gameId, isGameActive, isSpectator]);

  const acceptDraw = useCallback(() => {
    if (!socket) return;
    socket.emit('accept_draw', { gameId });
    setDrawOffer(null);
  }, [socket, gameId, setDrawOffer]);

  const declineDraw = useCallback(() => {
    if (!socket) return;
    socket.emit('decline_draw', { gameId });
    setDrawOffer(null);
  }, [socket, gameId, setDrawOffer]);

  return { makeMove, resign, offerDraw, acceptDraw, declineDraw, drawOffer };
}
