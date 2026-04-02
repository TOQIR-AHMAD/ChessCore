import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { Chessboard } from 'react-chessboard';
import api from '../services/api.js';

const CATEGORY_ICONS = { BookOpen: '📖', Zap: '⚡', Flag: '🏁', Brain: '🧠' };

export default function Learn() {
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [lessons, setLessons] = useState([]);
  const [selectedLesson, setSelectedLesson] = useState(null);
  const [lessonData, setLessonData] = useState(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/lessons/categories').then(r => {
      setCategories(r.data);
      if (r.data.length > 0) {
        setSelectedCategory(r.data[0]);
        loadLessons(r.data[0].id);
      }
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const loadLessons = async (categoryId) => {
    try {
      const { data } = await api.get(`/lessons/category/${categoryId}`);
      setLessons(data);
    } catch {}
  };

  const loadLesson = async (lesson) => {
    try {
      const { data } = await api.get(`/lessons/${lesson.id}`);
      setLessonData(data);
      setSelectedLesson(lesson);
      setCurrentStep(0);
    } catch {
      toast.error('Failed to load lesson');
    }
  };

  const handleCategorySelect = (cat) => {
    setSelectedCategory(cat);
    setSelectedLesson(null);
    setLessonData(null);
    loadLessons(cat.id);
  };

  const completeLesson = async () => {
    try {
      await api.post(`/lessons/${selectedLesson.id}/complete`);
      toast.success('Lesson completed! 🎉');
      setLessons(prev => prev.map(l => l.id === selectedLesson.id
        ? { ...l, progress: { completed: true, completedAt: new Date() } } : l));
    } catch {}
  };

  const content = lessonData?.content ? JSON.parse(lessonData.content) : null;
  const steps = content?.steps || [];
  const currentStepData = steps[currentStep];

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="text-5xl animate-pulse">📚</div></div>;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="font-display text-3xl font-bold">Learn Chess</h1>
        <p className="text-muted mt-1">Master openings, tactics, endgames, and strategy</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Category sidebar */}
        <div className="lg:col-span-1 space-y-2">
          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => handleCategorySelect(cat)}
              className={`w-full text-left p-4 rounded-xl border transition-all ${
                selectedCategory?.id === cat.id
                  ? 'bg-gold/10 border-gold text-cream'
                  : 'card border-transparent hover:border-charcoal-600'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="text-2xl">{CATEGORY_ICONS[cat.icon] || '📖'}</span>
                <div>
                  <p className="font-semibold text-sm">{cat.title}</p>
                  <p className="text-xs text-muted">{cat._count?.lessons || 0} lessons</p>
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Lesson list or lesson view */}
        {!selectedLesson ? (
          <div className="lg:col-span-3">
            {selectedCategory && (
              <>
                <h2 className="font-display text-xl font-bold mb-4">{selectedCategory.title}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {lessons.map((lesson, i) => (
                    <motion.button
                      key={lesson.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                      onClick={() => loadLesson(lesson)}
                      className="card p-5 text-left hover:border-gold/40 transition-colors group"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <h3 className="font-semibold group-hover:text-gold transition-colors">{lesson.title}</h3>
                        {lesson.progress?.completed && (
                          <span className="text-green-400 text-lg ml-2">✓</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`badge text-xs capitalize ${
                          lesson.difficulty === 'beginner' ? 'bg-green-500/20 text-green-400'
                          : lesson.difficulty === 'intermediate' ? 'bg-yellow-500/20 text-yellow-400'
                          : 'bg-red-500/20 text-red-400'
                        }`}>
                          {lesson.difficulty}
                        </span>
                      </div>
                    </motion.button>
                  ))}

                  {lessons.length === 0 && (
                    <div className="col-span-2 text-center py-12 text-muted">
                      <p className="text-4xl mb-3">📚</p>
                      <p>No lessons in this category yet</p>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="lg:col-span-3">
            <div className="flex items-center gap-3 mb-6">
              <button
                onClick={() => { setSelectedLesson(null); setLessonData(null); }}
                className="btn-ghost p-2"
              >
                ←
              </button>
              <div>
                <h2 className="font-display text-xl font-bold">{lessonData?.title}</h2>
                <p className="text-xs text-muted capitalize">{lessonData?.difficulty} • {selectedCategory?.title}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
              {/* Board */}
              <div className="md:col-span-3">
                {currentStepData?.fen ? (
                  <div className="w-full aspect-square">
                    <Chessboard
                      position={currentStepData.fen}
                      arePiecesDraggable={false}
                      customLightSquareStyle={{ backgroundColor: '#f0d9b5' }}
                      customDarkSquareStyle={{ backgroundColor: '#b58863' }}
                    />
                  </div>
                ) : (
                  <div className="w-full aspect-square bg-charcoal-800 rounded-xl flex items-center justify-center">
                    <span className="text-5xl opacity-30">♔</span>
                  </div>
                )}
              </div>

              {/* Content */}
              <div className="md:col-span-2 space-y-4">
                <div className="card p-5">
                  <p className="text-sm leading-relaxed">{currentStepData?.text || lessonData?.content}</p>
                </div>

                {/* Step navigation */}
                {steps.length > 1 && (
                  <div>
                    <div className="flex gap-1 mb-3">
                      {steps.map((_, i) => (
                        <button
                          key={i}
                          onClick={() => setCurrentStep(i)}
                          className={`flex-1 h-2 rounded-full transition-colors ${
                            i === currentStep ? 'bg-gold' : i < currentStep ? 'bg-gold/40' : 'bg-charcoal-700'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-xs text-muted text-center">Step {currentStep + 1} of {steps.length}</p>
                  </div>
                )}

                <div className="flex gap-3">
                  {currentStep > 0 && (
                    <button onClick={() => setCurrentStep(s => s - 1)} className="btn-secondary flex-1">← Previous</button>
                  )}
                  {currentStep < steps.length - 1 ? (
                    <button onClick={() => setCurrentStep(s => s + 1)} className="btn-primary flex-1">Next →</button>
                  ) : (
                    <button onClick={completeLesson} className="btn-primary flex-1">
                      ✓ Complete Lesson
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
