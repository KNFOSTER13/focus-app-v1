import React, { useState, useEffect } from 'react';
import { ChevronRight, Plus, X, Shuffle, Check, ChevronDown, Sparkles, Upload, FileText, Loader, Video, ArrowLeft } from 'lucide-react';

const KimberlyFocus = () => {
  const [tasks, setTasks] = useState([]);
  const [focusMode, setFocusMode] = useState(false);
  const [currentFocusTask, setCurrentFocusTask] = useState(null);
  const [expandedTasks, setExpandedTasks] = useState(new Set());
  const [showWelcome, setShowWelcome] = useState(true);
  const [currentPage, setCurrentPage] = useState('upload'); // 'upload' or 'tasks'
  
  // Document and video upload states
  const [uploadedFile, setUploadedFile] = useState(null);
  const [fileContent, setFileContent] = useState(null);
  const [userGoal, setUserGoal] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState(null);
  const [goalSuggestions, setGoalSuggestions] = useState([]);
  const [isAnalyzingDocument, setIsAnalyzingDocument] = useState(false);

  // AI states
  const [isLoadingAI, setIsLoadingAI] = useState({});
  const [showSuggestions, setShowSuggestions] = useState({});
  const [suggestions, setSuggestions] = useState({});

  // Color palette
  const colors = {
    primary1: '#9e93e6', // New light purple for gradients
    primary2: '#9667E0', // Updated purple for headings and buttons
    primary3: '#9781ED',
    primary4: '#5D04D9',
    primary5: '#914BF2',
    bgDark: '#1A1A1A', // Dark charcoal grey
    bgDarker: '#111111', // Even darker charcoal grey
    bgCard: 'rgba(255, 255, 255, 0.05)',
    border: 'rgba(255, 255, 255, 0.1)',
    text: '#fff',
    textMuted: 'rgba(255, 255, 255, 0.6)'
  };

  // Add Google Font
  useEffect(() => {
    const link = document.createElement('link');
    link.href = 'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&display=swap';
    link.rel = 'stylesheet';
    document.head.appendChild(link);
  }, []);

  // API call for document/video analysis with Gemini
  const analyzeWithGemini = async (contents, goal) => {
    const prompt = `You are a task breakdown expert. Analyze the provided content (document, image, or video) and the user's goal.
    
    User's Goal: ${goal}
    
    Based on the content and the user's goal, create:
    1. A clear, action-oriented task name (max 50 characters)
    2. Between 5-12 specific, actionable steps to accomplish this goal
    
    Respond ONLY with valid JSON in exactly this format:
    {
      "taskName": "Clear action-oriented task name",
      "steps": [
        "Specific actionable step 1",
        "Specific actionable step 2",
        "etc..."
      ]
    }
    
    Make each step concrete and specific. Focus on actions the user can actually take.
    DO NOT include any text outside the JSON structure.`;

    const payload = {
      contents: [{
        parts: [...contents, { text: prompt }]
      }],
      generationConfig: {
        responseMimeType: "application/json"
      }
    };
    
    const apiKey = "";
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;

    let retryCount = 0;
    const maxRetries = 5;

    while (retryCount < maxRetries) {
      try {
        const response = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        if (response.ok) {
          const data = await response.json();
          const responseText = data.candidates[0].content.parts[0].text;
          const result = JSON.parse(responseText);
          return result;
        } else {
          // Handle API errors
          if (response.status === 429) {
            retryCount++;
            const delay = Math.pow(2, retryCount) * 1000;
            console.error(`API rate limit exceeded. Retrying in ${delay / 1000} seconds...`);
            await new Promise(resolve => setTimeout(resolve, delay));
          } else {
            console.error(`API request failed with status: ${response.status}`);
            throw new Error(`API request failed: ${response.status}`);
          }
        }
      } catch (error) {
        console.error("Error during API fetch:", error);
        throw error;
      }
    }
    throw new Error("Failed to get response from Gemini API after multiple retries.");
  };

  // Get AI subtasks using Gemini
  const getAISubtasks = async (taskId, taskText) => {
    setIsLoadingAI({ ...isLoadingAI, [taskId]: true });
    
    const prompt = `Break down this task into 5-7 specific, actionable subtasks:
    
    Task: "${taskText}"
    
    Respond ONLY with a JSON array of subtask strings. Each subtask should be:
    - Concrete and specific
    - Small enough to complete in one sitting
    - Action-oriented (starts with a verb)
    
    Example format:
    ["First specific action", "Second specific action", "Third specific action"]
    
    DO NOT include any text outside the JSON array.`;

    const payload = {
      contents: [{
        parts: [{ text: prompt }]
      }],
      generationConfig: {
        responseMimeType: "application/json"
      }
    };
    
    const apiKey = "";
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;

    let retryCount = 0;
    const maxRetries = 5;

    while (retryCount < maxRetries) {
      try {
        const response = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        if (response.ok) {
          const data = await response.json();
          const responseText = data.candidates[0].content.parts[0].text;
          const subtasks = JSON.parse(responseText);
          setSuggestions({ ...suggestions, [taskId]: subtasks });
          setShowSuggestions({ ...showSuggestions, [taskId]: true });
          return;
        } else {
          if (response.status === 429) {
            retryCount++;
            const delay = Math.pow(2, retryCount) * 1000;
            console.error(`API rate limit exceeded. Retrying in ${delay / 1000} seconds...`);
            await new Promise(resolve => setTimeout(resolve, delay));
          } else {
            console.error(`API request failed with status: ${response.status}`);
            throw new Error(`API request failed: ${response.status}`);
          }
        }
      } catch (error) {
        console.error("Error during API fetch:", error);
        window.alert("Sorry, couldn't generate subtasks. Please try again or add them manually.");
        return;
      }
    }
    window.alert("Failed to get response from Gemini API after multiple retries. Please try again later.");
  };

  // Analyze document and suggest goals
  const analyzeDocumentForSuggestions = async (file) => {
    setIsAnalyzingDocument(true);
    setError(null);
  
    try {
      let fileParts = [];
      const mimeType = file.type;
      const isVideo = mimeType.startsWith('video/');
      const isAudio = mimeType.startsWith('audio/');

      if (isVideo || isAudio) {
        // Mock suggestions for video and audio as the full API implementation is more complex
        setGoalSuggestions([
          `Summarize the key events in this video/audio`,
          `Create a script outline based on this content`,
          `Identify all spoken dialogue and their timestamps`,
          `Create a detailed plan for re-using this content`
        ]);
        setIsAnalyzingDocument(false);
        return;
      } else {
        fileParts.push({
          inlineData: {
            data: fileContent,
            mimeType: mimeType,
          }
        });
      }

      const prompt = `Analyze this document/image and suggest 4-6 specific, actionable goals someone might want to accomplish with it.
      
      Consider the document type, content, and structure. Suggestions should be diverse and practical.
      
      Respond ONLY with a JSON array of suggestion strings. Each suggestion should be 10-50 words and action-oriented.
      
      Example format:
      ["First specific goal suggestion", "Second specific goal suggestion", "Third specific goal suggestion"]
      
      DO NOT include any text outside the JSON array.`;

      const payload = {
        contents: [{
          parts: [...fileParts, { text: prompt }]
        }],
        generationConfig: {
          responseMimeType: "application/json"
        }
      };
      
      const apiKey = "";
      const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;
  
      let response;
      let retryCount = 0;
      const maxRetries = 5;

      while (retryCount < maxRetries) {
        try {
          response = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });

          if (response.ok) {
            const data = await response.json();
            const responseText = data.candidates[0].content.parts[0].text;
            const suggestions = JSON.parse(responseText);
            setGoalSuggestions(suggestions);
            break;
          } else {
            if (response.status === 429) {
              retryCount++;
              const delay = Math.pow(2, retryCount) * 1000;
              console.error(`API rate limit exceeded. Retrying in ${delay / 1000} seconds...`);
              await new Promise(resolve => setTimeout(resolve, delay));
            } else {
              console.error(`API request failed with status: ${response.status}`);
              throw new Error(`API request failed: ${response.status}`);
            }
          }
        } catch (error) {
          console.error("Error getting suggestions:", error);
          setGoalSuggestions([]);
          break;
        }
      }
    } finally {
      setIsAnalyzingDocument(false);
    }
  };

  // Handle file upload
  const handleFileUpload = (event) => {
    const file = event.target.files[0];
    if (!file) {
      setUploadedFile(null);
      setFileContent(null);
      setGoalSuggestions([]);
      return;
    }

    setUploadedFile(file);
    setError(null);
    setGoalSuggestions([]);

    const reader = new FileReader();
    reader.onload = (e) => {
      const fileContent = e.target.result.split(',')[1];
      setFileContent(fileContent);
      analyzeDocumentForSuggestions(file);
    };
    
    if (file.type.startsWith('image/') || file.type.startsWith('application/pdf') || file.type.startsWith('video/') || file.type.startsWith('audio/')) {
        reader.readAsDataURL(file);
    } else {
        reader.readAsText(file);
    }
  };

  // Process document/video with AI
  const processDocument = async () => {
    if (!uploadedFile || !userGoal.trim()) {
      setError("Please upload a document or video and describe your goal.");
      return;
    }

    setIsProcessing(true);
    setError(null);

    try {
      const mimeType = uploadedFile.type;
      const fileParts = [];
      const isVideo = mimeType.startsWith('video/');
      const isAudio = mimeType.startsWith('audio/');
      
      if (isVideo || isAudio) {
        // Mock video/audio processing for now
        const mockResult = {
          taskName: `Analyze and Break Down Content: "${uploadedFile.name}"`,
          steps: [
            "Review the content to understand the overall theme.",
            "Identify key points and timestamps for reference.",
            "Extract a list of all spoken dialogue or important sounds.",
            "Summarize the main points and key takeaways from the content.",
            "Create a detailed plan for re-using the content."
          ]
        };
        
        const mainTask = {
          id: generateId(),
          text: mockResult.taskName,
          completed: false,
          subtasks: mockResult.steps.map(step => ({
            id: generateId(),
            text: step,
            completed: false,
            subtasks: []
          }))
        };
        setTasks([mainTask]);
        setExpandedTasks(new Set([mainTask.id]));
      } else if (uploadedFile.type.startsWith('image/') || uploadedFile.type === 'application/pdf') {
        fileParts.push({
          inlineData: {
            data: fileContent,
            mimeType: mimeType,
          }
        });

        const result = await analyzeWithGemini(fileParts, userGoal);
        
        // Create main task
        const mainTask = {
          id: generateId(),
          text: result.taskName,
          completed: false,
          subtasks: result.steps.map(step => ({
            id: generateId(),
            text: step,
            completed: false,
            subtasks: []
          }))
        };
        setTasks([mainTask]);
        setExpandedTasks(new Set([mainTask.id]));
      } else {
        // Handle text files
        fileParts.push({
          text: uploadedFile.content
        });

        const result = await analyzeWithGemini(fileParts, userGoal);
        
        // Create main task
        const mainTask = {
          id: generateId(),
          text: result.taskName,
          completed: false,
          subtasks: result.steps.map(step => ({
            id: generateId(),
            text: step,
            completed: false,
            subtasks: []
          }))
        };
        setTasks([mainTask]);
        setExpandedTasks(new Set([mainTask.id]));
      }
      
      setUploadedFile(null);
      setFileContent(null);
      setUserGoal('');
      setShowWelcome(false);
      setCurrentPage('tasks');
    } catch (err) {
      setError("Error processing document. Please try again.");
      console.error("Processing error:", err);
    } finally {
      setIsProcessing(false);
    }
  };

  // Generate unique ID
  const generateId = () => Math.random().toString(36).substr(2, 9);

  // Manual add subtask
  const addManualSubtask = (parentId, parentText) => {
    const input = window.prompt(
      `Add a subtask for "${parentText}"\n\n` +
      `Tip: Be specific! For example:\n` +
      `• "Research competitor pricing"\n` +
      `• "Write introduction paragraph"\n` +
      `• "Call John about project"`
    );
    
    if (!input) return;
    addTask(parentId, input);
  };

  // Add task
  const addTask = (parentId = null, taskText = '') => {
    const newTask = {
      id: generateId(),
      text: taskText,
      completed: false,
      subtasks: []
    };

    if (parentId) {
      setTasks(prevTasks => {
        const updateTask = (tasks) => {
          return tasks.map(task => {
            if (task.id === parentId) {
              return { ...task, subtasks: [...task.subtasks, newTask] };
            }
            if (task.subtasks.length > 0) {
              return { ...task, subtasks: updateTask(task.subtasks) };
            }
            return task;
          });
        };
        return updateTask(prevTasks);
      });
      setExpandedTasks(prev => new Set([...prev, parentId]));
    } else {
      setTasks([...tasks, newTask]);
    }
  };

  // Add suggested subtasks
  const addSuggestedSubtasks = (parentId, selectedSubtasks) => {
    selectedSubtasks.forEach(subtaskText => {
      const newTask = {
        id: generateId(),
        text: subtaskText,
        completed: false,
        subtasks: []
      };

      setTasks(prevTasks => {
        const updateTask = (tasks) => {
          return tasks.map(task => {
            if (task.id === parentId) {
              return { ...task, subtasks: [...task.subtasks, newTask] };
            }
            if (task.subtasks.length > 0) {
              return { ...task, subtasks: updateTask(task.subtasks) };
            }
            return task;
          });
        };
        return updateTask(prevTasks);
      });
    });

    setExpandedTasks(prev => new Set([...prev, parentId]));
    setShowSuggestions({ ...showSuggestions, [parentId]: false });
    setSuggestions({ ...suggestions, [parentId]: [] });
  };

  // Toggle task completion
  const toggleTask = (taskId) => {
    const updateTask = (tasks) => {
      return tasks.map(task => {
        if (task.id === taskId) {
          return { ...task, completed: !task.completed };
        }
        if (task.subtasks.length > 0) {
          return { ...task, subtasks: updateTask(task.subtasks) };
        }
        return task;
      });
    };
    setTasks(updateTask(tasks));
  };

  // Delete task
  const deleteTask = (taskId) => {
    const removeTask = (tasks) => {
      return tasks.filter(task => {
        if (task.id === taskId) return false;
        if (task.subtasks.length > 0) {
          task.subtasks = removeTask(task.subtasks);
        }
        return true;
      });
    };
    setTasks(removeTask(tasks));
  };

  // Get all leaf tasks
  const getLeafTasks = (taskList = tasks) => {
    let leafTasks = [];
    taskList.forEach(task => {
      if (!task.completed) {
        if (task.subtasks.length === 0) {
          leafTasks.push(task);
        } else {
          leafTasks = [...leafTasks, ...getLeafTasks(task.subtasks)];
        }
      }
    });
    return leafTasks;
  };

  // Start focus mode
  const startFocusMode = () => {
    const leafTasks = getLeafTasks();
    if (leafTasks.length > 0) {
      const randomTask = leafTasks[Math.floor(Math.random() * leafTasks.length)];
      setCurrentFocusTask(randomTask);
      setFocusMode(true);
    }
  };

  // Get next random task
  const nextTask = () => {
    const leafTasks = getLeafTasks();
    if (leafTasks.length > 0) {
      const availableTasks = leafTasks.filter(task => task.id !== currentFocusTask?.id);
      if (availableTasks.length > 0) {
        const randomTask = availableTasks[Math.floor(Math.random() * availableTasks.length)];
        setCurrentFocusTask(randomTask);
      } else if (leafTasks.length > 0) {
        setCurrentFocusTask(leafTasks[0]);
      }
    } else {
      setFocusMode(false);
      setCurrentFocusTask(null);
      window.alert('🎉 Amazing! You\'ve completed all your tasks!');
    }
  };

  // Complete current focus task
  const completeFocusTask = () => {
    if (currentFocusTask) {
      toggleTask(currentFocusTask.id);
      nextTask();
    }
  };

  // Toggle expand/collapse
  const toggleExpand = (taskId) => {
    setExpandedTasks(prev => {
      const newSet = new Set(prev);
      if (newSet.has(taskId)) {
        newSet.delete(taskId);
      } else {
        newSet.add(taskId);
      }
      return newSet;
    });
  };

  // Welcome Modal Component
  const WelcomeModal = ({ onClose }) => {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center p-8 z-50 animate-fadeIn" onClick={onClose}>
        <div className="rounded-3xl p-10 max-w-2xl w-full border border-violet-700 shadow-2xl animate-slideUp text-center" style={{backgroundColor: colors.bgDark}} onClick={e => e.stopPropagation()}>
          <div className="text-6xl mb-4 animate-sparkle">
            <Sparkles style={{color: colors.primary2}}/>
          </div>
          
          <h2 className="text-3xl font-medium mb-4" style={{ color: colors.primary2 }}>
            Kimberly's Focus
          </h2>
          
          <p className="text-white mb-8 text-lg leading-relaxed">
            Upload any document, image, or video. Describe your goal, and let Gemini AI create an intelligent task breakdown tailored to your specific needs.
          </p>

          <div className="text-left bg-white bg-opacity-5 rounded-xl p-6 mb-8">
            <h3 className="text-xl font-medium mb-4" style={{color: colors.primary2}}>How it works:</h3>
            <ol className="list-none p-0 flex flex-col gap-3" style={{color: colors.primary2}}>
              <li className="flex items-start gap-3">
                <span className="font-bold">1.</span>
                <span>Upload a document, image (PDF, TXT, JPG), or video (MP4, MOV).</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="font-bold">2.</span>
                <span>Describe what you want to achieve with the file.</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="font-bold">3.</span>
                <span>Gemini AI analyzes the content and creates a custom task breakdown.</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="font-bold">4.</span>
                <span>Further break down any step with AI or add your own tasks.</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="font-bold">5.</span>
                <span>Use Focus Mode to tackle one step at a time and stay on track.</span>
              </li>
            </ol>
          </div>

          <p className="text-sm text-gray-400 mb-6">Powered by Gemini</p>

          <button
            onClick={onClose}
            className="px-12 py-4 border-none rounded-full text-white cursor-pointer font-semibold text-lg transition-all duration-300 shadow-lg hover:translate-y-[-2px] hover:shadow-xl"
            style={{background: `linear-gradient(135deg, ${colors.primary1}, ${colors.primary2})`, boxShadow: `0 8px 30px rgba(151, 129, 237, 0.4)`}}
          >
            Let's Get Started
          </button>
        </div>
      </div>
    );
  };

  // Suggestions Modal Component
  const SuggestionsModal = ({ taskId, taskText, suggestions, onClose, onAdd }) => {
    const [selected, setSelected] = useState(new Set(suggestions.map((_, index) => index)));

    const toggleSelection = (index) => {
      const newSelected = new Set(selected);
      if (newSelected.has(index)) {
        newSelected.delete(index);
      } else {
        newSelected.add(index);
      }
      setSelected(newSelected);
    };

    const handleAdd = () => {
      const selectedSubtasks = suggestions.filter((_, index) => selected.has(index));
      onAdd(taskId, selectedSubtasks);
    };

    return (
      <div className="fixed inset-0 bg-black bg-opacity-80 flex items-center justify-center p-8 z-40 animate-fadeIn" onClick={onClose}>
        <div className="rounded-3xl p-8 max-w-2xl w-full max-h-[80vh] overflow-auto border border-violet-700 shadow-2xl animate-slideUp" style={{backgroundColor: colors.bgDark, borderColor: colors.primary2}} onClick={e => e.stopPropagation()}>
          <h3 className="text-2xl mb-4 flex items-center gap-2" style={{color: colors.primary2}}>
            <Sparkles className="w-6 h-6" />
            AI broke down: "{taskText}"
          </h3>

          <div className="flex flex-col gap-2.5 mb-6">
            {suggestions.map((suggestion, index) => (
              <div
                key={index}
                onClick={() => toggleSelection(index)}
                className={`p-4 rounded-xl cursor-pointer transition-all duration-300 flex items-center gap-4
                  ${selected.has(index) ? 'border-2' : 'bg-white bg-opacity-5 border-2 border-transparent hover:bg-opacity-10'}`}
                  style={{borderColor: selected.has(index) ? colors.primary2 : 'transparent', backgroundColor: selected.has(index) ? 'rgba(150, 103, 224, 0.2)' : 'rgba(255, 255, 255, 0.05)'}}
              >
                <div className={`w-5 h-5 border-2 rounded-md flex items-center justify-center transition-all duration-300`} style={{borderColor: colors.primary2, backgroundColor: selected.has(index) ? colors.primary2 : 'transparent'}}>
                  {selected.has(index) && <Check className="w-3 h-3 text-white" />}
                </div>
                <span className="text-white">{suggestion}</span>
              </div>
            ))}
          </div>

          <div className="flex gap-4 justify-end">
            <button
              onClick={onClose}
              className="px-6 py-3 bg-transparent border border-white border-opacity-20 rounded-xl text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleAdd}
              disabled={selected.size === 0}
              className={`px-6 py-3 border-none rounded-xl text-white font-semibold transition-all duration-300
                ${selected.size > 0 ? 'cursor-pointer hover:shadow-lg hover:shadow-violet-800/40' : 'cursor-not-allowed opacity-50'}`}
              style={{background: `linear-gradient(135deg, ${colors.primary1}, ${colors.primary2})`}}
            >
              Add {selected.size} Step{selected.size !== 1 ? 's' : ''}
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Task Item Component
  const TaskItem = ({ task, depth = 0 }) => {
    const isExpanded = expandedTasks.has(task.id);
    const hasSubtasks = task.subtasks.length > 0;
    const [isHovered, setIsHovered] = useState(false);

    return (
      <div className="mb-2">
        <div 
          className="flex items-center p-4 rounded-xl transition-all duration-300"
          style={{
            background: isHovered ? 'rgba(150, 103, 224, 0.05)' : 'rgba(255, 255, 255, 0.03)',
            border: `1px solid ${isHovered ? colors.primary2 : 'rgba(255, 255, 255, 0.1)'}`,
            marginLeft: `${depth * 24}px`,
            opacity: task.completed ? 0.5 : 1,
          }}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
        >
          <button
            onClick={() => toggleTask(task.id)}
            className="w-5 h-5 border-2 rounded-md bg-transparent mr-4 cursor-pointer flex items-center justify-center text-white"
            style={{ borderColor: colors.primary2, backgroundColor: task.completed ? colors.primary2 : 'transparent' }}
          >
            {task.completed && <Check className="w-3 h-3" />}
          </button>
          
          <span className={`flex-1 ${task.completed ? 'line-through text-gray-400' : 'text-white'}`}>
            {task.text}
          </span>

          <div className={`flex gap-2 transition-opacity duration-300 ${isHovered ? 'opacity-100' : 'opacity-0'}`}>
            {!hasSubtasks && (
              <>
                <button
                  onClick={() => addManualSubtask(task.id, task.text)}
                  className="w-8 h-8 bg-white bg-opacity-5 border border-white border-opacity-10 rounded-lg text-white text-opacity-60 cursor-pointer flex items-center justify-center"
                  title="Add subtask manually"
                >
                  <Plus className="w-4 h-4" />
                </button>

                <button
                  onClick={() => getAISubtasks(task.id, task.text)}
                  disabled={isLoadingAI[task.id]}
                  className={`px-3 border rounded-lg text-violet-400 cursor-pointer flex items-center gap-1
                  ${isLoadingAI[task.id] ? 'opacity-50 cursor-not-allowed' : 'opacity-100'}`}
                  style={{background: 'rgba(150, 103, 224, 0.2)', borderColor: colors.primary2, color: colors.primary2}}
                  title="Break down with AI"
                >
                  {isLoadingAI[task.id] ? (
                    <Loader className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span className="text-xs">AI</span>
                    </>
                  )}
                </button>
              </>
            )}
            
            {hasSubtasks && (
              <button
                onClick={() => toggleExpand(task.id)}
                className="w-8 h-8 bg-white bg-opacity-5 border border-white border-opacity-10 rounded-lg text-white text-opacity-60 cursor-pointer flex items-center justify-center"
              >
                {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              </button>
            )}
            
            <button
              onClick={() => deleteTask(task.id)}
              className="w-8 h-8 bg-red-600/20 border border-red-600/50 rounded-lg text-red-400 cursor-pointer flex items-center justify-center"
              title="Delete"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        
        {isExpanded && hasSubtasks && (
          <div className="mt-2">
            {task.subtasks.map(subtask => (
              <TaskItem key={subtask.id} task={subtask} depth={depth + 1} />
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderUploadPage = () => (
    <main className="max-w-6xl mx-auto p-8">
      {/* Document Upload Section */}
      <div className="bg-white bg-opacity-5 border border-white border-opacity-10 rounded-2xl p-8 mb-8" style={{backgroundColor: colors.bgDark}}>
        <h2 className="text-2xl font-medium mb-6" style={{ color: colors.primary2 }}>
          Upload & Analyze Content
        </h2>

        <div className="flex flex-col gap-4">
          {/* File Upload */}
          <div>
            <label className="block mb-2 text-gray-400 text-sm">
              1. Upload your document, image, or video (PDF, TXT, JPG, PNG, MP4, etc.)
            </label>
            <input
              type="file"
              accept=".txt,.pdf,.doc,.docx,.jpg,.jpeg,.png,.gif,.webp,.svg,.mp4,.mov,.mp3"
              onChange={handleFileUpload}
              className="block w-full p-4 border-2 rounded-xl text-white text-base cursor-pointer input-focus-glow"
              style={{backgroundColor: colors.bgDarker, borderColor: colors.primary2}}
            />
             <div className="mt-2 text-gray-400 text-xs">
              <p>File limits: Images and documents up to 50 MB. Videos up to 2 GB (total length up to 5 minutes).</p>
            </div>
            {uploadedFile && (
              <div className="mt-2 text-violet-400 text-sm flex items-center gap-1" style={{color: colors.primary2}}>
                <Check className="w-4 h-4" />
                Uploaded: {uploadedFile.name}
              </div>
            )}
          </div>

          {/* Goal Input */}
          <div>
            <label className="block mb-2 text-gray-400 text-sm">
              2. What do you want to achieve?
            </label>
            
            {/* AI Suggestions */}
            {isAnalyzingDocument && (
              <div className="mb-4 p-4 rounded-xl flex items-center gap-2 text-violet-400" style={{borderColor: colors.primary2, backgroundColor: 'rgba(150, 103, 224, 0.2)', color: colors.primary2}}>
                <Loader className="w-4 h-4 animate-spin" />
                <span>Analyzing content and generating suggestions...</span>
              </div>
            )}
            
            {goalSuggestions.length > 0 && (
              <div className="mb-4 p-4 rounded-xl" style={{borderColor: colors.primary2, backgroundColor: 'rgba(150, 103, 224, 0.2)'}}>
                <div className="text-sm font-medium mb-2" style={{ color: colors.primary2 }}>
                  <Sparkles className="w-4 h-4 inline-block mr-1" />
                  AI Suggestions (click to use):
                </div>
                <div className="flex flex-col gap-2">
                  {goalSuggestions.map((suggestion, index) => (
                    <button
                      key={index}
                      onClick={() => setUserGoal(suggestion)}
                      className={`p-3 rounded-lg text-white text-sm text-left transition-all duration-300
                        ${userGoal === suggestion ? 'border' : 'bg-white bg-opacity-5 border border-transparent hover:bg-opacity-10'}`}
                        style={{backgroundColor: userGoal === suggestion ? 'rgba(150, 103, 224, 0.2)' : 'rgba(255, 255, 255, 0.05)', borderColor: userGoal === suggestion ? colors.primary2 : 'transparent'}}
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
                <div className="mt-2 text-xs text-gray-400 italic">
                  Or write your own custom goal below:
                </div>
              </div>
            )}
            
            <textarea
              value={userGoal}
              onChange={(e) => setUserGoal(e.target.value)}
              placeholder={goalSuggestions.length > 0 
                ? "Select a suggestion above or write your own custom goal..."
                : "E.g., 'Summarize key points', 'Recreate this design', 'Research every term mentioned'..."}
              className="w-full min-h-[100px] p-4 rounded-xl text-white text-base resize-y outline-none input-focus-glow"
              style={{backgroundColor: colors.bgDarker, borderColor: colors.primary2}}
            />
          </div>

          {/* Error Display */}
          {error && (
            <div className="p-4 bg-red-900/20 border border-red-700 rounded-lg text-red-400">
              {error}
            </div>
          )}

          {/* Process Button */}
          <button
            onClick={processDocument}
            disabled={!uploadedFile || !userGoal.trim() || isProcessing}
            className={`px-8 py-4 border-none rounded-xl text-white font-semibold text-lg flex items-center justify-center gap-2 transition-all duration-300
              ${uploadedFile && userGoal.trim() && !isProcessing ? 'cursor-pointer hover:shadow-lg' : 'cursor-not-allowed opacity-50'}`}
            style={{background: `linear-gradient(135deg, ${colors.primary1}, ${colors.primary2})`, boxShadow: `0 8px 30px rgba(150, 103, 224, 0.4)`}}
          >
            {isProcessing ? (
              <>
                <Loader className="w-5 h-5 animate-spin" />
                Analyzing with Gemini AI...
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5" />
                Analyze & Create Task Plan
              </>
            )}
          </button>
        </div>
      </div>
    </main>
  );

  const renderTasksPage = () => (
    <main className="max-w-6xl mx-auto p-8">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-medium" style={{ color: colors.primary2 }}>
          Your Task Breakdown
        </h2>
        <button
          onClick={() => setCurrentPage('upload')}
          className="px-4 py-2 bg-white bg-opacity-5 border border-white border-opacity-10 rounded-lg text-white text-sm flex items-center gap-1"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
      </div>
      
      {tasks.length > 0 && (
        <div className="flex flex-col gap-2">
          {tasks.map(task => (
            <TaskItem key={task.id} task={task} depth={0} />
          ))}
        </div>
      )}

      <div className="text-center mt-16 text-gray-400 text-sm">
        <p>Click <Sparkles className="w-3 h-3 inline" /> to further break down any step with AI</p>
        <p>Use Focus Mode to work on one small step at a time</p>
      </div>
    </main>
  );

  if (focusMode && currentFocusTask) {
    return (
      <div className="min-h-screen flex items-center justify-center p-8" style={{ backgroundColor: colors.bgDark}}>
        <div className="text-center max-w-4xl w-full">
          <h2 className="text-5xl font-light mb-16 leading-tight text-white" style={{ textShadow: `0 0 30px rgba(150, 103, 224, 0.3)`}}>
            {currentFocusTask.text}
          </h2>
          
          <div className="flex gap-6 justify-center mb-12">
            <button
              onClick={completeFocusTask}
              className="px-10 py-4 border-none rounded-full text-white cursor-pointer text-lg font-semibold flex items-center gap-2"
              style={{background: `linear-gradient(135deg, ${colors.primary1}, ${colors.primary2})`, boxShadow: `0 8px 30px rgba(150, 103, 224, 0.4)`}}
            >
              <Check className="w-5 h-5" />
              Complete
            </button>
            
            <button
              onClick={nextTask}
              className="px-10 py-4 bg-transparent border-2 rounded-full text-white cursor-pointer text-lg font-semibold flex items-center gap-2"
              style={{borderColor: colors.primary2}}
            >
              <Shuffle className="w-5 h-5" />
              Next
            </button>
          </div>
          
          <button
            onClick={() => setFocusMode(false)}
            className="bg-transparent border-none text-gray-400 cursor-pointer text-base underline"
          >
            Exit Focus Mode
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen font-sans p-0 m-0" style={{backgroundColor: colors.bgDark, color: colors.text}}>
      <style>
        {`
          html, body, #root {
            height: 100%;
            margin: 0;
            padding: 0;
            overflow: hidden;
          }

          @keyframes spin {
            to { transform: rotate(360deg); }
          }
          
          @keyframes fadeIn {
            from { opacity: 0; }
            to { opacity: 1; }
          }
          
          @keyframes sparkle {
            0%, 100% { transform: scale(1) rotate(0deg); }
            50% { transform: scale(1.2) rotate(180deg); }
          }
          
          @keyframes slideUp {
            from { transform: translateY(50px); opacity: 0; }
            to { transform: translateY(0); opacity: 1; }
          }

          .input-focus-glow:focus {
            box-shadow: 0 0 10px ${colors.primary2}, inset 0 0 3px ${colors.primary2};
            border-color: ${colors.primary2};
          }

          body {
            font-family: 'DM Sans', sans-serif;
          }
        `}
      </style>
      
      {/* Header */}
      <header className="border-b border-white border-opacity-10 p-4 backdrop-blur-md sticky top-0 z-10" style={{backgroundColor: colors.bgDarker}}>
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <h1 className="text-4xl font-medium flex items-center gap-2 text-white">
            <Sparkles className="w-10 h-10" style={{color: colors.primary2}} />
            Kimberly's Focus
          </h1>
          <button
            onClick={startFocusMode}
            disabled={getLeafTasks().length === 0}
            className={`px-6 py-2 border-none rounded-full text-white font-semibold text-base transition-all duration-300
            ${getLeafTasks().length > 0 ? 'cursor-pointer hover:shadow-lg hover:shadow-violet-800/40' : 'cursor-not-allowed opacity-50'}`}
            style={{background: `linear-gradient(135deg, ${colors.primary1}, ${colors.primary2})`, boxShadow: `0 8px 30px rgba(150, 103, 224, 0.4)`}}
          >
            Focus Mode
          </button>
        </div>
      </header>

      {/* Main Content */}
      {currentPage === 'upload' ? renderUploadPage() : renderTasksPage()}

      {/* Suggestions Modals */}
      {Object.entries(showSuggestions).map(([taskId, show]) => {
        if (!show || !suggestions[taskId]) return null;
        
        const findTask = (tasks, id) => {
          for (const task of tasks) {
            if (task.id === id) return task;
            const found = findTask(task.subtasks, id);
            if (found) return found;
          }
          return null;
        };
        
        const task = findTask(tasks, taskId);
        
        return (
          <SuggestionsModal
            key={taskId}
            taskId={taskId}
            taskText={task?.text || ''}
            suggestions={suggestions[taskId]}
            onClose={() => setShowSuggestions({ ...showSuggestions, [taskId]: false })}
            onAdd={addSuggestedSubtasks}
          />
        );
      })}

      {/* Welcome Modal */}
      {showWelcome && tasks.length === 0 && (
        <WelcomeModal onClose={() => setShowWelcome(false)} />
      )}
    </div>
  );
};

export default KimberlyFocus;
