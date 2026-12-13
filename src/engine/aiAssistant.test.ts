import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDeterministicDesignPlan,
  DOMAIN_REFUSAL_MESSAGE,
  executeAIDesignPlan,
  validateDesignPromptDomain,
} from './aiAssistant.ts';
import { PROJECT_TEMPLATES } from './templates.ts';

test('validateDesignPromptDomain accepts UDS design topics and refuses unrelated topics verbatim', () => {
  assert.equal(validateDesignPromptDomain('Design a minimalist geometric logo for a studio').valid, true);
  assert.equal(validateDesignPromptDomain('Build a network topology diagram with router and switch').valid, true);
  assert.equal(validateDesignPromptDomain('Create a CAD mounting plate blueprint with bolt holes').valid, true);

  assert.equal(
    DOMAIN_REFUSAL_MESSAGE,
    'I am the Universal Drawing Studio AI Assistant. I only support drawing, graphic design, image editing, vector design, diagrams, CAD, and features available in this application.'
  );

  const weather = validateDesignPromptDomain('What is the weather forecast tomorrow?');
  assert.equal(weather.valid, false);
  assert.equal(weather.refusalReason, DOMAIN_REFUSAL_MESSAGE);

  const code = validateDesignPromptDomain('Write a Python bubble sort algorithm');
  assert.equal(code.valid, false);
  assert.equal(code.refusalReason, DOMAIN_REFUSAL_MESSAGE);
});

test('buildDeterministicDesignPlan creates executable operations for logos, diagrams, CAD, and image edits', () => {
  const logoPlan = buildDeterministicDesignPlan(
    'Design a minimalist geometric studio logo badge',
    'generate'
  );
  assert.equal(logoPlan.rejected, false);
  assert.match(logoPlan.structuredPrompt, /PROJECT:/);
  assert.match(logoPlan.structuredPrompt, /DESIGN TYPE:/);
  assert.ok(logoPlan.operations.length >= 3);

  const baseProject = PROJECT_TEMPLATES[0].create();
  const logoRes = executeAIDesignPlan(
    baseProject,
    logoPlan,
    baseProject.layers[0].id,
    []
  );
  assert.ok(logoRes.addedIds.length >= 3);
  assert.equal(logoRes.switchModule, undefined);

  const imgPlan = buildDeterministicDesignPlan('Make my selected image brighter', 'generate');
  assert.equal(imgPlan.rejected, false);
  assert.ok(imgPlan.operations.some((op) => op.imageAdjustmentsPatch?.brightness && op.imageAdjustmentsPatch.brightness > 0));
});

test('buildDeterministicDesignPlan rejects off-topic requests without mutating project', () => {
  const refused = buildDeterministicDesignPlan('Give me a pasta recipe for dinner', 'generate');
  assert.equal(refused.rejected, true);
  assert.equal(refused.refusalReason, DOMAIN_REFUSAL_MESSAGE);
  assert.equal(refused.operations.length, 0);
});
