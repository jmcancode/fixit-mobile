/**
 * Empty states: the faded shapes behind "nothing here yet", none behind
 * "couldn't load", and the gradient call to action.
 */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {EmptyState} from '../src/components/ui/EmptyState';

async function render(el: React.ReactElement) {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(el);
  });
  return tree;
}

const ghosts = (tree: ReactTestRenderer.ReactTestRenderer) =>
  tree.root.findAll(
    (n) =>
      n.props.accessibilityElementsHidden === true &&
      n.props.pointerEvents === 'none',
  ).length;

test('nothing here yet shows the shapes of what will be, and the CTA works', async () => {
  const onAction = jest.fn();
  const tree = await render(
    <EmptyState
      title='Nothing requested yet'
      message='Tell us what needs fixing.'
      actionLabel='Request a fix'
      onAction={onAction}
    />,
  );
  expect(ghosts(tree)).toBeGreaterThan(0);
  const cta = tree.root.find(
    (n) =>
      n.props.accessibilityRole === 'button' &&
      n.props.accessibilityLabel === 'Request a fix' &&
      typeof n.props.onPress === 'function',
  );
  await act(async () => cta.props.onPress());
  expect(onAction).toHaveBeenCalled();
});

test('couldn’t load leaves the shapes out, so it never looks like loading', async () => {
  const offline = await render(
    <EmptyState icon='cloud-offline-outline' title='Couldn’t load' />,
  );
  expect(ghosts(offline)).toBe(0);
  const explicit = await render(<EmptyState variant='error' title='Oops' />);
  expect(ghosts(explicit)).toBe(0);
});
