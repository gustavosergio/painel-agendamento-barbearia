const prices = document.querySelector('#prices');
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

function priceList(title, services, shorten) {
  const section = document.createElement('section');
  section.className = 'price-group';
  const heading = document.createElement('h3');
  heading.textContent = title;
  const list = document.createElement('ul');

  for (const { name, price } of services) {
    const item = document.createElement('li');
    const link = document.createElement('a');
    const amount = document.createElement('strong');
    link.href = '/agendar?servico=' + encodeURIComponent(name);
    link.textContent = shorten ? name.replace(/^Manutenção de /, '').replace(/^./, letter => letter.toUpperCase()) : name;
    amount.textContent = currency.format(price);
    link.append(amount);
    item.append(link);
    list.append(item);
  }

  section.append(heading, list);
  return section;
}

try {
  const response = await fetch('/api/info');
  if (!response.ok) throw new Error();
  const { services } = await response.json();
  const maintenance = service => service.name.startsWith('Manutenção de ');
  prices.replaceChildren(
    priceList('Corte e barba', services.filter(service => !maintenance(service)), false),
    priceList('Manutenção', services.filter(maintenance), true)
  );
} catch {
  prices.textContent = 'Os preços estão indisponíveis no momento.';
}
