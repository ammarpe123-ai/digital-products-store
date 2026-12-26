// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { ToolWorkspace } from '@/components/tools/tool-workspace';

afterEach(() => cleanup());

describe('invoice builder', () => {
  it('parses quoted product names and Persian digits without corrupting totals', () => {
    render(<ToolWorkspace slug="invoice-builder" />);
    const rows = screen.getByRole('textbox', { name: /اقلام/ });
    fireEvent.change(rows, {
      target: { value: 'کیف لپ‌تاپ,۲,۴۵۰۰۰۰\n"کابل، شارژر",۱,۱۲۰۰۰۰' },
    });

    expect(screen.getByText(/کیف لپ‌تاپ/)).toBeTruthy();
    expect(screen.getByText(/کابل، شارژر/)).toBeTruthy();
    expect(screen.getByText(/۱٬۰۲۰٬۰۰۰ تومان/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'چاپ \/ ذخیره PDF' })).not.toBeDisabled();
  });

  it('blocks export when a row has an invalid quantity or price', () => {
    render(<ToolWorkspace slug="invoice-builder" />);
    fireEvent.change(screen.getByRole('textbox', { name: /اقلام/ }), {
      target: { value: 'کالا,0,500' },
    });

    expect(screen.getByRole('alert').textContent).toContain('ردیف ۱ معتبر نیست');
    expect(screen.getByRole('button', { name: 'چاپ \/ ذخیره PDF' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'خروجی CSV' })).toBeDisabled();
  });

  it('reports an unclosed quote instead of silently dropping invoice rows', () => {
    render(<ToolWorkspace slug="invoice-builder" />);
    fireEvent.change(screen.getByRole('textbox', { name: /اقلام/ }), {
      target: { value: '"کالای ناقص,1,100' },
    });

    expect(screen.getByRole('alert').textContent).toContain('کوتیشن');
    expect(screen.getByRole('button', { name: 'چاپ \/ ذخیره PDF' })).toBeDisabled();
  });
});
