import { fireEvent, render, screen } from "@testing-library/react-native";
import { TablePager } from "../components/TablePager";

describe("TablePager", () => {
  it("shows the record summary on the left and page controls on the right", async () => {
    const onPageChange = jest.fn();
    await render(
      <TablePager
        page={1}
        totalPages={2}
        start={1}
        end={10}
        total={12}
        noun="players"
        onPageChange={onPageChange}
      />,
    );

    expect(screen.getByText("1 to 10 of 12 players")).toBeTruthy();
    await fireEvent.press(screen.getByLabelText("Next"));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });
});
