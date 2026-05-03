import type { Meta, StoryObj } from "@storybook/react";
import { Input } from "./input";
import { Label } from "./label";

const meta: Meta<typeof Input> = {
  title: "UI/Input",
  component: Input,
  tags: ["autodocs"],
  argTypes: {
    disabled: { control: "boolean" },
    placeholder: { control: "text" },
    type: { control: "select", options: ["text", "email", "password", "number", "search"] },
  },
};

export default meta;
type Story = StoryObj<typeof Input>;

export const Default: Story = {
  args: { placeholder: "CNPJ do cliente..." },
};

export const WithLabel: Story = {
  render: () => (
    <div className="space-y-1.5 w-72">
      <Label htmlFor="cnpj">CNPJ</Label>
      <Input id="cnpj" placeholder="00.000.000/0001-00" />
    </div>
  ),
};

export const Disabled: Story = {
  args: { disabled: true, placeholder: "Campo desabilitado", value: "Valor fixo" },
};

export const WithError: Story = {
  render: () => (
    <div className="space-y-1.5 w-72">
      <Label htmlFor="cnpj-error">CNPJ</Label>
      <Input id="cnpj-error" aria-invalid="true" placeholder="00.000.000/0001-00" />
      <p className="text-xs text-destructive">CNPJ inválido ou já cadastrado.</p>
    </div>
  ),
};

export const Password: Story = {
  args: { type: "password", placeholder: "Senha do certificado..." },
};
