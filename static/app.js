const badge = document.getElementById('user-count-badge');
const alertContainer = document.getElementById('alert-container');
const lastChecked = document.getElementById('last-checked');
const simulateBtn = document.getElementById('simulate-btn');

let lastCount = Number(window.INITIAL_COUNT || 0);

// helper: show bootstrap alert (auto-dismiss)
function showAlert(message, type = 'success', timeout = 4000) {
  const wrapper = document.createElement('div');
  wrapper.innerHTML = `
    <div class="alert alert-${type} alert-dismissible fade show" role="alert">
      ${message}
      <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    </div>
  `;
  alertContainer.prepend(wrapper);
  if (timeout) {
    setTimeout(() => {
      try {
        const alertEl = wrapper.querySelector('.alert');
        const bsAlert = bootstrap.Alert.getOrCreateInstance(alertEl);
        bsAlert.close();
      } catch (e) { /* ignore */ }
    }, timeout);
  }
}

// update UI with a new count
function updateCountUI(newCount) {
  badge.textContent = newCount.toLocaleString();
  lastChecked.textContent = new Date().toLocaleTimeString();
}

// poll endpoint and detect increments
async function pollCount() {
  try {
    const res = await fetch('/api/users/count', { cache: 'no-store' });
    if (!res.ok) throw new Error('Network response not ok');
    const data = await res.json();
    const newCount = Number(data.count || 0);

    if (newCount > lastCount) {
      const diff = newCount - lastCount;
      // flash a Bootstrap alert when count increases
      showAlert(`Users increased by ${diff} — ${lastCount} → ${newCount}`, 'success', 5000);
      lastCount = newCount;
    } else if (newCount < lastCount) {
      // rare: server decreased; show info
      showAlert(`Users count changed: ${lastCount} → ${newCount}`, 'info', 4000);
      lastCount = newCount;
    }
    updateCountUI(newCount);
  } catch (err) {
    console.error('Polling error', err);
    showAlert('Could not fetch count (network error)', 'danger', 4000);
  }
}

// simulate button (calls increment endpoint to make testing easy)
simulateBtn.addEventListener('click', async () => {
  simulateBtn.disabled = true;
  try {
    const res = await fetch('/api/users/increment', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ n: 1 })
    });
    if (res.ok) {
      const data = await res.json();
      // update UI immediately (poll will also cover it)
      const newCount = Number(data.count || 0);
      showAlert(`Simulated +1 user (now ${newCount})`, 'secondary', 2500);
      lastCount = newCount;
      updateCountUI(newCount);
    } else {
      showAlert('Simulation failed', 'danger', 3000);
    }
  } catch (err) {
    console.error(err);
    showAlert('Network error during simulation', 'danger', 3000);
  } finally {
    simulateBtn.disabled = false;
  }
});

// start polling every 5 seconds
document.addEventListener('DOMContentLoaded', () => {
  updateCountUI(lastCount);
  pollCount();               // immediate first call
  setInterval(pollCount, 5000);
});
