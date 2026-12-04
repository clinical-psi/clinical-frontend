import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  Container,
  Group,
  Loader,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import {
  dashboardApi,
  type Dashboard,
  type DashboardCurrency,
} from "../../data/http/dashboardApi";
import { errorMessage } from "../../components/feedback/feedbackContext";

type Period = "3" | "6" | "12";

function currentMonth() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "2-digit",
  }).formatToParts(new Date());
  return `${parts.find((part) => part.type === "year")?.value}-${parts.find((part) => part.type === "month")?.value}`;
}

const money = (currency: string, value: number) =>
  `${currency} ${value.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function summarize(data: Dashboard, currency: string) {
  const entries = data.specialists.flatMap((item) =>
    item.currencies.filter((entry) => entry.currency === currency),
  );
  const sum = (pick: (entry: DashboardCurrency) => number) =>
    entries.reduce((total, entry) => total + Math.round(pick(entry) * 100), 0) /
    100;
  const revenue = sum((entry) => entry.revenue);
  const specialistCost = sum((entry) => entry.specialistCost);
  const hallCost = sum((entry) => entry.hallCost);
  const complete =
    data.warnings.length === 0 &&
    data.specialists.every((item) => item.warnings.length === 0);
  return {
    revenue,
    specialistCost,
    hallCost,
    result: complete ? revenue - specialistCost - hallCost : null,
  };
}

const series = [
  { key: "revenue", label: "Ingresos", color: "var(--mantine-color-blue-6)" },
  { key: "cost", label: "Costos", color: "var(--mantine-color-orange-6)" },
  { key: "result", label: "Resultado", color: "var(--mantine-color-teal-7)" },
] as const;

function EvolutionChart({
  data,
  currency,
}: {
  data: Dashboard[];
  currency: string;
}) {
  const points = data.map((item) => {
    const total = summarize(item, currency);
    return {
      month: item.month,
      revenue: total.revenue,
      cost: total.specialistCost + total.hallCost,
      result: total.result,
    };
  });
  const values = points.flatMap((point) => [
    point.revenue,
    point.cost,
    ...(point.result === null ? [] : [point.result]),
  ]);
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const range = max - min || 1;
  const x = (index: number) =>
    70 + index * (700 / Math.max(points.length - 1, 1));
  const y = (value: number) => 25 + ((max - value) / range) * 200;
  const baseline = y(0);

  return (
    <>
      <Group gap="md" mb="sm">
        {series.map((item) => (
          <Group key={item.key} gap={6}>
            <span
              aria-hidden="true"
              style={{
                background: item.color,
                width: 12,
                height: 12,
                borderRadius: 2,
              }}
            />
            <Text size="sm">{item.label}</Text>
          </Group>
        ))}
      </Group>
      <div style={{ overflowX: "auto" }}>
        <svg
          viewBox="0 0 800 260"
          role="img"
          aria-label={`Evolución mensual de ingresos, costos y resultado en ${currency}`}
          style={{
            display: "block",
            width: "100%",
            minWidth: points.length > 6 ? 620 : 360,
          }}
        >
          <line
            x1="70"
            x2="770"
            y1={baseline}
            y2={baseline}
            stroke="var(--mantine-color-gray-5)"
          />
          <text
            x="65"
            y="20"
            textAnchor="end"
            fontSize="11"
            fill="currentColor"
          >
            {max.toFixed(0)}
          </text>
          <text
            x="65"
            y={baseline + 4}
            textAnchor="end"
            fontSize="11"
            fill="currentColor"
          >
            0
          </text>
          {min < 0 && (
            <text
              x="65"
              y="230"
              textAnchor="end"
              fontSize="11"
              fill="currentColor"
            >
              {min.toFixed(0)}
            </text>
          )}
          {series.map((item) => (
            <g key={item.key}>
              {points.slice(1).map((point, index) => {
                const previous = points[index][item.key];
                const value = point[item.key];
                return previous === null || value === null ? null : (
                  <line
                    key={point.month}
                    x1={x(index)}
                    y1={y(previous)}
                    x2={x(index + 1)}
                    y2={y(value)}
                    stroke={item.color}
                    strokeWidth="2.5"
                  />
                );
              })}
              {points.map((point, index) => {
                const value = point[item.key];
                return value === null ? null : (
                  <circle
                    key={point.month}
                    cx={x(index)}
                    cy={y(value)}
                    r="3.5"
                    fill={item.color}
                  >
                    <title>
                      {point.month} · {item.label}: {money(currency, value)}
                    </title>
                  </circle>
                );
              })}
            </g>
          ))}
          {points.map((point, index) => (
            <text
              key={point.month}
              x={x(index)}
              y="250"
              textAnchor="middle"
              fontSize="10"
              fill="currentColor"
            >
              {point.month.slice(2)}
            </text>
          ))}
        </svg>
      </div>
      <Text size="xs" c="dimmed" mt="xs">
        Ingresos y costos son importes conocidos. Los resultados incompletos no
        se dibujan.
      </Text>
      <details>
        <summary>Ver datos mensuales</summary>
        <Table.ScrollContainer minWidth={500}>
          <Table mt="sm" striped>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Mes</Table.Th>
                <Table.Th>Ingresos conocidos</Table.Th>
                <Table.Th>Costos conocidos</Table.Th>
                <Table.Th>Resultado</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {points.map((point) => (
                <Table.Tr key={point.month}>
                  <Table.Td>{point.month}</Table.Td>
                  <Table.Td>{money(currency, point.revenue)}</Table.Td>
                  <Table.Td>{money(currency, point.cost)}</Table.Td>
                  <Table.Td>
                    {point.result === null
                      ? "Incompleto"
                      : money(currency, point.result)}
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </details>
    </>
  );
}

export function DashboardPage() {
  const [month, setMonth] = useState(currentMonth);
  const [currency, setCurrency] = useState("PEN");
  const [specialist, setSpecialist] = useState("all");
  const [period, setPeriod] = useState<Period>("6");
  const [data, setData] = useState<Dashboard | null>(null);
  const [trend, setTrend] = useState<Dashboard[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [trendLoading, setTrendLoading] = useState(true);
  const [error, setError] = useState("");
  const [trendError, setTrendError] = useState("");
  const [retry, setRetry] = useState(0);
  const [trendRetry, setTrendRetry] = useState(0);

  useEffect(() => {
    let active = true;
    dashboardApi
      .get(month)
      .then((result) => {
        if (active) {
          setData(result);
          setError("");
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setData(null);
          setError(errorMessage(err, "No se pudo cargar el dashboard."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [month, retry]);

  useEffect(() => {
    let active = true;
    dashboardApi
      .trend(month, Number(period))
      .then((result) => {
        if (active) {
          setTrend(result);
          setTrendError("");
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setTrend(null);
          setTrendError(errorMessage(err, "No se pudo cargar la evolución."));
        }
      })
      .finally(() => {
        if (active) setTrendLoading(false);
      });
    return () => {
      active = false;
    };
  }, [month, period, trendRetry]);

  const specialists = data?.specialists ?? [];
  const selectedSpecialist = specialists.find(
    (item) => String(item.id) === specialist,
  );
  const visible =
    specialist === "all"
      ? specialists
      : selectedSpecialist
        ? [selectedSpecialist]
        : [];
  const totals = data ? summarize(data, currency) : null;
  const warnings =
    data?.specialists.filter((item) => item.warnings.length > 0) ?? [];
  const amounts = visible.map((item) => ({
    ...item,
    amounts: item.currencies.find((entry) => entry.currency === currency),
  }));
  const maxBar = Math.max(
    1,
    ...amounts.flatMap(({ amounts: entry }) =>
      entry
        ? [
            entry.revenue,
            entry.specialistCost + entry.hallCost,
            Math.abs(entry.contribution ?? 0),
          ]
        : [],
    ),
  );

  return (
    <Container size="xl" py="xl">
      <Stack gap="lg">
        <Group justify="space-between" align="flex-end">
          <div>
            <Title order={1}>Dashboard administrativo</Title>
            <Text size="sm" c="dimmed">
              Finanzas mensuales del centro
            </Text>
          </div>
          <Group align="flex-end">
            <TextInput
              type="month"
              label="Mes"
              value={month}
              max={currentMonth()}
              onChange={(event) => {
                const value = event.currentTarget.value;
                if (value && value !== month) {
                  setLoading(true);
                  setTrendLoading(true);
                  setMonth(value);
                  setSpecialist("all");
                }
              }}
            />
            <Select
              label="Moneda"
              data={["PEN", "USD", "EUR"]}
              allowDeselect={false}
              value={currency}
              onChange={(value) => {
                if (value) setCurrency(value);
              }}
            />
          </Group>
        </Group>
        <Text size="sm" c="dimmed">
          Citas atendidas, pagadas o no. Resultado operativo = ingresos −
          remuneraciones − salas; no incluye otros gastos. El mes en curso es
          provisional. Sin conversión de moneda.
        </Text>
        {loading ? (
          <Loader />
        ) : error ? (
          <Alert color="red">
            {error}{" "}
            <Button
              size="xs"
              variant="subtle"
              onClick={() => {
                setLoading(true);
                setRetry((value) => value + 1);
              }}
            >
              Reintentar
            </Button>
          </Alert>
        ) : (
          data &&
          totals && (
            <>
              <SimpleGrid cols={{ base: 1, sm: 2, lg: 4 }}>
                {[
                  {
                    label: "Ingresos por citas atendidas",
                    value: money(currency, totals.revenue),
                    note: "Importe conocido",
                  },
                  {
                    label: "Costo de especialistas",
                    value: money(currency, totals.specialistCost),
                    note: "Importe conocido",
                  },
                  {
                    label: "Costo de salas",
                    value: money(currency, totals.hallCost),
                    note: "Importe conocido",
                  },
                  {
                    label: "Resultado operativo",
                    value:
                      totals.result === null
                        ? "Incompleto"
                        : money(currency, totals.result),
                    note: "Sin otros gastos",
                  },
                ].map((card) => (
                  <Card withBorder key={card.label}>
                    <Text size="sm" c="dimmed">
                      {card.label}
                    </Text>
                    <Title order={3} mt="xs">
                      {card.value}
                    </Title>
                    <Text size="xs" c="dimmed" mt="xs">
                      {card.note}
                    </Text>
                  </Card>
                ))}
              </SimpleGrid>
              {(data.warnings.length > 0 || warnings.length > 0) && (
                <Alert color="yellow" title="Datos incompletos">
                  <Stack gap={4}>
                    {data.warnings.map((warning) => (
                      <Text size="sm" key={warning}>
                        {warning}
                      </Text>
                    ))}
                    {warnings.map((item) => (
                      <Text size="sm" key={item.id}>
                        {item.name}: {item.warnings.join(" ")}
                      </Text>
                    ))}
                  </Stack>
                </Alert>
              )}
              <Paper withBorder p="lg" radius="md">
                <Group justify="space-between" align="flex-end" mb="md">
                  <div>
                    <Title order={4}>Resultado por especialista</Title>
                    <Text size="sm" c="dimmed">
                      Ingresos, costos y resultado del mes seleccionado.
                    </Text>
                  </div>
                  <Select
                    label="Especialista"
                    value={
                      selectedSpecialist || specialist === "all"
                        ? specialist
                        : "all"
                    }
                    allowDeselect={false}
                    onChange={(value) => {
                      if (value) setSpecialist(value);
                    }}
                    data={[
                      { value: "all", label: "Todas" },
                      ...specialists.map((item) => ({
                        value: String(item.id),
                        label: item.name,
                      })),
                    ]}
                  />
                </Group>
                {amounts.length === 0 ? (
                  <Text size="sm" c="dimmed">
                    No hay especialistas para mostrar.
                  </Text>
                ) : (
                  <Stack>
                    {amounts.map(({ id, name, amounts: entry }) => (
                      <div key={id}>
                        <Text size="sm" fw={600}>
                          {name}
                        </Text>
                        {!entry ? (
                          <Text size="sm" c="dimmed">
                            Sin importes en {currency}.
                          </Text>
                        ) : (
                          [
                            {
                              label: "Ingreso",
                              value: entry.revenue,
                              color: "var(--mantine-color-blue-6)",
                            },
                            {
                              label: "Costos",
                              value: entry.specialistCost + entry.hallCost,
                              color: "var(--mantine-color-orange-6)",
                            },
                            {
                              label: "Resultado",
                              value: entry.contribution ?? null,
                              color: "var(--mantine-color-teal-7)",
                            },
                          ].map((bar) => (
                            <Group key={bar.label} gap="xs" wrap="nowrap">
                              <Text size="xs" w={65}>
                                {bar.label}
                              </Text>
                              {bar.value !== null && (
                                <div
                                  aria-hidden="true"
                                  style={{
                                    background:
                                      bar.value < 0
                                        ? "var(--mantine-color-red-6)"
                                        : bar.color,
                                    width: `${(Math.abs(bar.value) / maxBar) * 50}%`,
                                    height: 12,
                                  }}
                                />
                              )}
                              <Text size="xs">
                                {bar.value === null
                                  ? "Incompleto"
                                  : money(currency, bar.value)}
                              </Text>
                            </Group>
                          ))
                        )}
                      </div>
                    ))}
                  </Stack>
                )}
              </Paper>
            </>
          )
        )}
        <Paper withBorder p="lg" radius="md">
          <Group justify="space-between" align="flex-end" mb="md">
            <div>
              <Title order={4}>Evolución mensual</Title>
              <Text size="sm" c="dimmed">
                Hasta el mes seleccionado, incluido.
              </Text>
            </div>
            <Select
              label="Período"
              allowDeselect={false}
              value={period}
              data={[
                { value: "3", label: "3 meses" },
                { value: "6", label: "6 meses" },
                { value: "12", label: "12 meses" },
              ]}
              onChange={(value) => {
                if (
                  (value === "3" || value === "6" || value === "12") &&
                  value !== period
                ) {
                  setTrendLoading(true);
                  setPeriod(value);
                }
              }}
            />
          </Group>
          {trendLoading ? (
            <Loader size="sm" />
          ) : trendError ? (
            <Alert color="red">
              {trendError}{" "}
              <Button
                size="xs"
                variant="subtle"
                onClick={() => {
                  setTrendLoading(true);
                  setTrendRetry((value) => value + 1);
                }}
              >
                Reintentar
              </Button>
            </Alert>
          ) : (
            trend && <EvolutionChart data={trend} currency={currency} />
          )}
        </Paper>
      </Stack>
    </Container>
  );
}
