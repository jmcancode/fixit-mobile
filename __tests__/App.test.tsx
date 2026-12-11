/**
 * Smoke tests for the theme and the checklist card. Full-app rendering is
 * covered by native QA since it pulls in many native modules.
 * @format
 */
import React from 'react';
import ReactTestRenderer, {act} from 'react-test-renderer';
import {theme, palettes} from '../src/theme';
import {STATUS_LABEL} from '../src/components/ui/StatusPill';
import {ContentProvider} from '../src/providers/ContentProvider';
import {ChecklistCard} from '../src/features/customer/ChecklistCard';

jest.mock('../src/services/catalog', () => ({
  getContent: jest.fn(() => Promise.reject(new Error('offline'))),
}));

test('light and dark palettes define the same tokens', () => {
  expect(Object.keys(palettes.dark).sort()).toEqual(
    Object.keys(palettes.light).sort(),
  );
  expect(theme.palette.steel).toBe('#365077');
});

test('every request status has a label', () => {
  ['requested', 'scheduled', 'on_the_way', 'done', 'canceled'].forEach((s) => {
    expect(STATUS_LABEL[s as keyof typeof STATUS_LABEL]).toBeTruthy();
  });
});

test('checking three yearly items meets the threshold', async () => {
  let checked = new Set<string>();
  const Harness = () => {
    const [state, setState] = React.useState(checked);
    checked = state;
    return <ChecklistCard checked={state} onChange={setState} />;
  };

  let tree!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = ReactTestRenderer.create(
      <ContentProvider>
        <Harness />
      </ContentProvider>,
    );
  });

  // Pressable and the view it renders both carry the props; keep one per item.
  const boxes = () => [
    ...new Set(
      tree.root
        .findAll(
          (n) =>
            n.props.accessibilityRole === 'checkbox' &&
            typeof n.props.onPress === 'function',
        )
        .map((n) => n.props.onPress as () => void),
    ),
  ];
  expect(boxes().length).toBeGreaterThanOrEqual(3);

  for (let i = 0; i < 3; i++) {
    await act(async () => {
      boxes()[i]();
    });
  }
  expect(checked.size).toBe(3);
  const text = JSON.stringify(tree.toJSON());
  expect(text).toContain('A plan covers this every year.');
  expect(text).toContain('Booked one at a time, that list runs about $375 a year.');
});
