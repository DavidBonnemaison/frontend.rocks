import { defineExperiment } from '@/lib/proof/define-experiment';

export default defineExperiment({
  id: 'parallel-orthogonal-state-independence',
  title: 'Orthogonal Region Independence in Parallel States',
  question: 'Does transitioning state in region R1 leave sibling region R2 intact in a parallel state machine?',
  kind: 'fixture',
  fixture: {
    html: '<div id="status"></div>',
    js: `
      class StateMachine {
        constructor(isParallel) {
          this.isParallel = isParallel;
          this.state = isParallel ? { r1: 'A', r2: 'X' } : { active: 'R1_A' };
        }
        send(event) {
          if (this.isParallel) {
            /*@variant*/
          } else {
            // Monolithic non-parallel machine resets or switches entire state on event
            if (this.state.active === 'R1_A' && event === 'STEP_R1') {
              this.state = { active: 'R1_B' };
            }
          }
        }
      }
      window.__machine = null;
      window.__run = (isParallel, targetR2) => {
        const machine = new StateMachine(isParallel);
        if (isParallel) {
          machine.state.r2 = targetR2;
        }
        machine.send('STEP_R1');
        return machine.state;
      };
    `
  },
  params: {
    initialR2: {
      kind: 'select',
      label: 'Initial R2 State',
      options: ['X', 'Y'],
      default: 'X'
    }
  },
  variants: {
    treatment: {
      label: 'Parallel orthogonal regions',
      js: `
        if (event === 'STEP_R1' && this.state.r1 === 'A') {
          this.state.r1 = 'B';
        }
      `
    },
    control: {
      label: 'Coupled reset (non-orthogonal)',
      js: `
        if (event === 'STEP_R1' && this.state.r1 === 'A') {
          this.state.r1 = 'B';
          this.state.r2 = 'RESET';
        }
      `
    }
  },
  mutation: {
    variant: 'treatment',
    remove: "this.state.r1 = 'B';"
  },
  observe: async (ctx) => {
    await ctx.settle();
    const run = (ctx.win as unknown as { __run: (isParallel: boolean, targetR2: string) => Record<string, string> }).__run;
    const initialR2 = (ctx.params?.initialR2 as string) || 'X';
    const result = run(true, initialR2);
    return {
      r1: result.r1,
      r2: result.r2
    };
  },
  expect: {
    'orthogonal-region-retains-x': {
      params: { initialR2: 'X' },
      treatment: { r1: 'B', r2: 'X' },
      control: { r1: 'B', r2: 'RESET' }
    },
    'orthogonal-region-retains-y': {
      params: { initialR2: 'Y' },
      treatment: { r1: 'B', r2: 'Y' },
      control: { r1: 'B', r2: 'RESET' }
    }
  }
});
