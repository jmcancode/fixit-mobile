/**
 * The member badge staff see on a customer: nothing for non-members, the
 * plan's name for members, and "priority customer" for screen readers.
 */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {MemberBadge, memberLabel} from '../src/components/ui/MemberBadge';

const render = (el: React.ReactElement) => {
  let tree!: ReactTestRenderer.ReactTestRenderer;
  act(() => {
    tree = ReactTestRenderer.create(el);
  });
  return tree;
};

test('no badge for someone who is not a member', () => {
  expect(render(<MemberBadge member={null} />).toJSON()).toBeNull();
  expect(
    render(<MemberBadge member={undefined} compact />).toJSON(),
  ).toBeNull();
});

test('labels use the plan name, with a fallback', () => {
  expect(memberLabel({plan: 'premier', planName: 'Premier'})).toBe(
    'Premier member',
  );
  expect(memberLabel({plan: 'premier', planName: 'Premier'}, true)).toBe(
    'Premier',
  );
  expect(memberLabel({plan: 'legacy', planName: null})).toBe(
    'Home Plan member',
  );
  expect(memberLabel({plan: 'legacy', planName: null}, true)).toBe('Member');
});

test('screen readers hear that this is a priority customer', () => {
  const tree = render(
    <MemberBadge member={{plan: 'plus', planName: 'Plus'}} compact />,
  );
  const badge = tree.root.findAll(
    (n) => n.props.accessibilityLabel === 'Plus member, priority customer',
  );
  expect(badge.length).toBeGreaterThan(0);
  expect(JSON.stringify(tree.toJSON())).toContain('Plus');
});
