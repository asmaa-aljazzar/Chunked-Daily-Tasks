// Fictional display-only data: no account fields or API requests are used.
export const insightsPreviewData = {
  has_full_previous_period: true,
  current: { focus_seconds: 37200, focus_days: 6, focus_sessions: 12, planned: 25, completed: 19, habit_due: 30, habit_done: 21, frozen: 1, reflection_days: 4 },
  previous: { focus_seconds: 28500, focus_days: 5, focus_sessions: 9, planned: 24, completed: 16, habit_due: 30, habit_done: 19, frozen: 0, reflection_days: 3 },
  heatmap: [[0,2400,1200,600],[0,4200,1800,0],[900,3000,1500,0],[0,1800,3600,0],[0,4800,1200,600],[0,3000,2400,1800],[0,0,1200,600]],
  focus_bands: [{seconds:900,sessions:1,days:1},{seconds:19200,sessions:6,days:5},{seconds:12900,sessions:4,days:4},{seconds:4200,sessions:2,days:2}],
  priorities: { high:{completed:7,planned:8}, medium:{completed:8,planned:11}, low:{completed:4,planned:6} },
  chunks: [{name:'Morning',completed:8,planned:10},{name:'Afternoon',completed:6,planned:8},{name:'Evening',completed:5,planned:7}],
  habits: [{id:1,title:'Read a little',done:6,due:7},{id:2,title:'Drink water',done:5,due:7},{id:3,title:'Take a walk',done:4,due:6},{id:4,title:'Stretch',done:3,due:5},{id:5,title:'Reflect',done:3,due:5}],
  goals: [{id:1,title:'Learn a new skill',completed:6},{id:2,title:'Build a healthy routine',completed:4},{id:3,title:'Read more books',completed:3}],
  daily: Array.from({length:7},(_,i)=>({date:'example-'+i,reflected:[0,2,3,6].includes(i)})),
}