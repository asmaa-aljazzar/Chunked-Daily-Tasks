import test from 'node:test'
import assert from 'node:assert/strict'
import { uniqueSuggestedSteps, suggestionChanges, selectedSteps } from './aiSuggestionSelection.js'
test('plan applies only changed fields and preserves an explicitly unassigned chunk',()=>{
  assert.deepEqual(suggestionChanges({chunkId:'2',priority:'medium'},{chunk_id:2,priority:'medium'}),{})
  assert.deepEqual(suggestionChanges({chunkId:'2',priority:'medium'},{chunk_id:null,priority:'medium'}),{chunk_id:null})
  assert.deepEqual(suggestionChanges({chunkId:'2',priority:'medium'},{chunk_id:3,priority:'high'}),{chunk_id:3,priority:'high'})
})
test('suggested tasks are unique even when a title is truncated',()=>{
  const long='a'.repeat(80)
  assert.deepEqual(uniqueSuggestedSteps(['Read',' read ','',long+' one',long+' two']).map(s=>s.title),['Read',long])
})
test('bulk add only includes explicitly selected tasks not already in the day',()=>{
  const steps=uniqueSuggestedSteps(['One','Two','Three'])
  assert.deepEqual(selectedSteps(steps,new Set(['one','two']),new Set(['one'])).map(s=>s.title),['Two'])
  assert.deepEqual(selectedSteps(steps,new Set(),new Set()),[])
})

test('estimates remain associated with each unique step and apply only valid changes',()=>{
  assert.deepEqual(uniqueSuggestedSteps(['Read','read','Write'],[20,30,45]).map(s=>s.estimatedMinutes),[20,45])
  assert.deepEqual(suggestionChanges({estimatedMinutes:20},{estimated_minutes:30}),{estimated_minutes:30})
  assert.deepEqual(suggestionChanges({estimatedMinutes:30},{estimated_minutes:30}),{})
  assert.deepEqual(suggestionChanges({estimatedMinutes:30},{estimated_minutes:-5}),{})
})
