import { fireEvent, render, screen, userEvent } from "@testing-library/react-native";
import { DataTable, DatePickerField, MonthCalendar, NumberField } from "../heroui-adapt";

describe("HeroUI table, calendar, and number field", () => {
  it("renders a table header and presses a row", async () => {
    const onPress = jest.fn();
    await render(
      <DataTable
        label="Roster"
        columns={[
          { key: "name", label: "Player", width: 140 },
          { key: "shirt", label: "No.", width: 72 },
        ]}
        rows={[{ key: "1", onPress, cells: ["Striker Nine", 9] }]}
      />,
    );

    expect(screen.getByText("Player")).toBeTruthy();
    fireEvent.press(screen.getByText("Striker Nine"));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it("selects a Sunday-first calendar day", async () => {
    const onSelect = jest.fn();
    await render(
      <MonthCalendar year={2026} monthIndex={11} onSelect={onSelect} onMonthChange={() => {}} />,
    );

    expect(screen.getByText("Sun")).toBeTruthy();
    fireEvent.press(screen.getByLabelText("2026-12-01"));
    expect(onSelect).toHaveBeenCalledWith("2026-12-01");
  });

  it("opens a date picker and returns the chosen day", async () => {
    const onChange = jest.fn();
    await render(<DatePickerField label="Date" value="2026-12-14" onChange={onChange} />);

    const trigger = screen.getByRole("button", { name: "Date" });
    await userEvent.press(trigger);
    fireEvent.press(screen.getByLabelText("2026-12-01"));
    expect(onChange).toHaveBeenCalledWith("2026-12-01");
  });

  it("increments a number field", async () => {
    const onChange = jest.fn();
    await render(<NumberField label="Goals" value="2" onChange={onChange} min={0} />);

    fireEvent.press(screen.getByLabelText("Increase Goals"));
    expect(onChange).toHaveBeenCalledWith("3");
  });
});
