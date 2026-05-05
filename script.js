const STORAGE_KEY = "boxJobTrackerData_v2";

let appData = {
	jobs: [],
	subBills: [],
	payApps: []
};

let currentView = "cash";
let selectedJobId = null;

function makeId(prefix) {
	return `${prefix}_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
}

function money(amount) {
	const number = Number(amount) || 0;

	return number.toLocaleString("en-US", {
		style: "currency",
		currency: "USD"
	});
}

function numberValue(value) {
	return Number(value) || 0;
}

function calculateNetAmount(gross, retainagePercent) {
	const grossAmount = numberValue(gross);
	const retainage = numberValue(retainagePercent);

	return grossAmount - (grossAmount * retainage / 100);
}

function calculateRetainageAmount(gross, retainagePercent) {
	const grossAmount = numberValue(gross);
	const retainage = numberValue(retainagePercent);

	return grossAmount * retainage / 100;
}

function saveData() {
	localStorage.setItem(STORAGE_KEY, JSON.stringify(appData));
}

function loadData() {
	const savedData = localStorage.getItem(STORAGE_KEY);

	if (!savedData) {
		return;
	}

	try {
		appData = JSON.parse(savedData);
	} catch (error) {
		console.error("Could not load data:", error);
	}
}

function getJobById(jobId) {
	return appData.jobs.find(job => job.id === jobId);
}

function getSubBillById(subBillId) {
	return appData.subBills.find(bill => bill.id === subBillId);
}

function getPayAppById(payAppId) {
	return appData.payApps.find(payApp => payApp.id === payAppId);
}

function getSubBillsForJob(jobId) {
	return appData.subBills.filter(bill => bill.jobId === jobId);
}

function getPayAppsForJob(jobId) {
	return appData.payApps.filter(payApp => payApp.jobId === jobId);
}

function getJobTotals(jobId) {
	const subBills = getSubBillsForJob(jobId);
	const payApps = getPayAppsForJob(jobId);

	const totalSubBills = subBills.reduce((sum, bill) => {
		return sum + numberValue(bill.netAmount);
	}, 0);

	const totalSubPaid = subBills.reduce((sum, bill) => {
		return bill.paid === "yes" ? sum + numberValue(bill.netAmount) : sum;
	}, 0);

	const totalPayApps = payApps.reduce((sum, payApp) => {
		return sum + numberValue(payApp.netExpected);
	}, 0);

	const totalCustomerPaid = payApps.reduce((sum, payApp) => {
		return payApp.paid === "yes" ? sum + numberValue(payApp.netExpected) : sum;
	}, 0);

	return {
		totalSubBills,
		totalSubPaid,
		totalPayApps,
		totalCustomerPaid,
		cashPosition: totalCustomerPaid - totalSubPaid,
		accrualProfit: totalPayApps - totalSubBills,
		payAppRealityProfit: totalPayApps - totalSubBills,
		openReceivable: totalPayApps - totalCustomerPaid,
		openSubPayable: totalSubBills - totalSubPaid
	};
}

function getAllTotals() {
	const totals = {
		totalSubBills: 0,
		totalSubPaid: 0,
		totalPayApps: 0,
		totalCustomerPaid: 0,
		openReceivable: 0,
		openSubPayable: 0
	};

	appData.jobs.forEach(job => {
		const jobTotals = getJobTotals(job.id);

		totals.totalSubBills += jobTotals.totalSubBills;
		totals.totalSubPaid += jobTotals.totalSubPaid;
		totals.totalPayApps += jobTotals.totalPayApps;
		totals.totalCustomerPaid += jobTotals.totalCustomerPaid;
		totals.openReceivable += jobTotals.openReceivable;
		totals.openSubPayable += jobTotals.openSubPayable;
	});

	totals.cashPosition = totals.totalCustomerPaid - totals.totalSubPaid;
	totals.accrualProfit = totals.totalPayApps - totals.totalSubBills;
	totals.payAppRealityProfit = totals.totalPayApps - totals.totalSubBills;

	return totals;
}

function getMainProfitInfo(totals) {
	if (currentView === "cash") {
		return {
			label: "Cash Position",
			amount: totals.cashPosition
		};
	}

	if (currentView === "accrual") {
		return {
			label: "Accrual Profit",
			amount: totals.accrualProfit
		};
	}

	return {
		label: "Pay App Reality Profit",
		amount: totals.payAppRealityProfit
	};
}

function getViewDescription() {
	if (currentView === "cash") {
		return "Cash View shows customer payments actually received minus sub payments actually made.";
	}

	if (currentView === "accrual") {
		return "Accrual View shows customer pay apps entered minus sub bills entered.";
	}

	return "Pay App Reality View helps show the expected job profit from pay apps before the customer cash has arrived.";
}

function setMoneyClass(element, amount) {
	element.classList.remove("positive", "negative");

	if (numberValue(amount) > 0) {
		element.classList.add("positive");
	}

	if (numberValue(amount) < 0) {
		element.classList.add("negative");
	}
}

function renderSummary() {
	const totals = getAllTotals();
	const mainProfit = getMainProfitInfo(totals);

	document.getElementById("totalPayApps").textContent = money(totals.totalPayApps);
	document.getElementById("totalCustomerPaid").textContent = money(totals.totalCustomerPaid);
	document.getElementById("totalSubBills").textContent = money(totals.totalSubBills);
	document.getElementById("totalSubPaid").textContent = money(totals.totalSubPaid);
	document.getElementById("openReceivable").textContent = money(totals.openReceivable);
	document.getElementById("openSubPayable").textContent = money(totals.openSubPayable);
	document.getElementById("activeJobCount").textContent = appData.jobs.length;

	document.getElementById("mainProfitLabel").textContent = mainProfit.label;

	const mainProfitAmount = document.getElementById("mainProfitAmount");
	mainProfitAmount.textContent = money(mainProfit.amount);
	setMoneyClass(mainProfitAmount, mainProfit.amount);

	document.getElementById("viewDescription").textContent = getViewDescription();
}

function renderJobSelectOptions() {
	const subBillJobSelect = document.getElementById("subBillJob");
	const payAppJobSelect = document.getElementById("payAppJob");

	subBillJobSelect.innerHTML = "";
	payAppJobSelect.innerHTML = "";

	if (appData.jobs.length === 0) {
		subBillJobSelect.innerHTML = `<option value="">Add a job first</option>`;
		payAppJobSelect.innerHTML = `<option value="">Add a job first</option>`;
		return;
	}

	appData.jobs.forEach(job => {
		const optionOne = document.createElement("option");
		optionOne.value = job.id;
		optionOne.textContent = job.name;
		subBillJobSelect.appendChild(optionOne);

		const optionTwo = document.createElement("option");
		optionTwo.value = job.id;
		optionTwo.textContent = job.name;
		payAppJobSelect.appendChild(optionTwo);
	});
}

function renderJobsList() {
	const jobsList = document.getElementById("jobsList");
	const searchValue = document.getElementById("jobSearchInput").value.toLowerCase().trim();

	jobsList.innerHTML = "";

	const filteredJobs = appData.jobs.filter(job => {
		const searchableText = `${job.name} ${job.customerName} ${job.status} ${job.notes}`.toLowerCase();
		return searchableText.includes(searchValue);
	});

	if (filteredJobs.length === 0) {
		jobsList.innerHTML = `<div class="empty-panel">No jobs found.</div>`;
		return;
	}

	filteredJobs.forEach(job => {
		const totals = getJobTotals(job.id);
		const mainProfit = getMainProfitInfo(totals);

		const row = document.createElement("div");
		row.className = "job-row";

		if (job.id === selectedJobId) {
			row.classList.add("active");
		}

		row.innerHTML = `
      <div class="job-row-main" data-job-id="${job.id}">
        <h3>${job.name}</h3>
        <p>${job.customerName}</p>
        <p>${job.status}</p>

        <div class="job-row-money">
          <span class="money-chip">
            <span>Pay Apps</span>
            <b>${money(totals.totalPayApps)}</b>
          </span>

          <span class="money-chip">
            <span>Sub Bills</span>
            <b>${money(totals.totalSubBills)}</b>
          </span>

          <span class="money-chip">
            <span>${mainProfit.label}</span>
            <b>${money(mainProfit.amount)}</b>
          </span>
        </div>
      </div>

      <div class="job-row-actions">
        <button class="small-btn edit" data-edit-job="${job.id}">Edit</button>
        <button class="small-btn delete" data-delete-job="${job.id}">Delete</button>
      </div>
    `;

		jobsList.appendChild(row);
	});

	document.querySelectorAll(".job-row-main").forEach(row => {
		row.addEventListener("click", () => {
			selectedJobId = row.dataset.jobId;
			renderApp();
		});
	});

	document.querySelectorAll("[data-edit-job]").forEach(button => {
		button.addEventListener("click", () => {
			startEditJob(button.dataset.editJob);
		});
	});

	document.querySelectorAll("[data-delete-job]").forEach(button => {
		button.addEventListener("click", () => {
			deleteJob(button.dataset.deleteJob);
		});
	});
}

function renderSelectedJobDetail() {
	const emptyJobMessage = document.getElementById("emptyJobMessage");
	const jobDetailView = document.getElementById("jobDetailView");

	if (!selectedJobId) {
		emptyJobMessage.classList.remove("hidden");
		jobDetailView.classList.add("hidden");
		return;
	}

	const job = getJobById(selectedJobId);

	if (!job) {
		selectedJobId = null;
		emptyJobMessage.classList.remove("hidden");
		jobDetailView.classList.add("hidden");
		return;
	}

	const totals = getJobTotals(job.id);
	const mainProfit = getMainProfitInfo(totals);

	emptyJobMessage.classList.add("hidden");
	jobDetailView.classList.remove("hidden");

	document.getElementById("selectedJobName").textContent = job.name;
	document.getElementById("selectedCustomerName").textContent = job.customerName;
	document.getElementById("selectedJobStatus").textContent = job.status;
	document.getElementById("selectedJobNotes").textContent = job.notes || "No notes yet.";

	document.getElementById("jobPayAppTotal").textContent = money(totals.totalPayApps);
	document.getElementById("jobCustomerPaidTotal").textContent = money(totals.totalCustomerPaid);
	document.getElementById("jobSubBillTotal").textContent = money(totals.totalSubBills);
	document.getElementById("jobSubPaidTotal").textContent = money(totals.totalSubPaid);

	document.getElementById("jobProfitLabel").textContent = mainProfit.label;

	const jobProfitAmount = document.getElementById("jobProfitAmount");
	jobProfitAmount.textContent = money(mainProfit.amount);
	setMoneyClass(jobProfitAmount, mainProfit.amount);

	renderPayAppsTable(job.id);
	renderSubBillsTable(job.id);
}

function renderPayAppsTable(jobId) {
	const tableBody = document.getElementById("payAppsTableBody");
	const payApps = getPayAppsForJob(jobId);

	tableBody.innerHTML = "";

	if (payApps.length === 0) {
		tableBody.innerHTML = `
      <tr>
        <td colspan="9">No customer pay apps entered for this job yet.</td>
      </tr>
    `;
		return;
	}

	payApps.forEach(payApp => {
		const retainageAmount = calculateRetainageAmount(payApp.grossAmount, payApp.retainagePercent);

		const row = document.createElement("tr");

		row.innerHTML = `
      <td>${payApp.payAppNumber}</td>
      <td>${payApp.billingMonth}</td>
      <td>${payApp.dateSent}</td>
      <td>${money(payApp.grossAmount)}</td>
      <td>${money(retainageAmount)}</td>
      <td>${money(payApp.netExpected)}</td>
      <td class="${payApp.paid === "yes" ? "paid-yes" : "paid-no"}">${payApp.paid === "yes" ? "Yes" : "No"}</td>
      <td>${payApp.paymentDate || "-"}</td>
      <td>
        <div class="row-actions">
          <button class="small-btn edit" data-edit-payapp="${payApp.id}">Edit</button>
          <button class="small-btn delete" data-delete-payapp="${payApp.id}">Delete</button>
        </div>
      </td>
    `;

		tableBody.appendChild(row);
	});

	document.querySelectorAll("[data-edit-payapp]").forEach(button => {
		button.addEventListener("click", () => {
			startEditPayApp(button.dataset.editPayapp);
		});
	});

	document.querySelectorAll("[data-delete-payapp]").forEach(button => {
		button.addEventListener("click", () => {
			deletePayApp(button.dataset.deletePayapp);
		});
	});
}

function renderSubBillsTable(jobId) {
	const tableBody = document.getElementById("subBillsTableBody");
	const subBills = getSubBillsForJob(jobId);

	tableBody.innerHTML = "";

	if (subBills.length === 0) {
		tableBody.innerHTML = `
      <tr>
        <td colspan="10">No sub bills entered for this job yet.</td>
      </tr>
    `;
		return;
	}

	subBills.forEach(bill => {
		const retainageAmount = calculateRetainageAmount(bill.grossAmount, bill.retainagePercent);

		const row = document.createElement("tr");

		row.innerHTML = `
      <td>${bill.subcontractor}</td>
      <td>${bill.invoiceNumber || "-"}</td>
      <td>${bill.billMonth}</td>
      <td>${bill.billDate}</td>
      <td>${money(bill.grossAmount)}</td>
      <td>${money(retainageAmount)}</td>
      <td>${money(bill.netAmount)}</td>
      <td class="${bill.paid === "yes" ? "paid-yes" : "paid-no"}">${bill.paid === "yes" ? "Yes" : "No"}</td>
      <td>${bill.paymentDate || "-"}</td>
      <td>
        <div class="row-actions">
          <button class="small-btn edit" data-edit-subbill="${bill.id}">Edit</button>
          <button class="small-btn delete" data-delete-subbill="${bill.id}">Delete</button>
        </div>
      </td>
    `;

		tableBody.appendChild(row);
	});

	document.querySelectorAll("[data-edit-subbill]").forEach(button => {
		button.addEventListener("click", () => {
			startEditSubBill(button.dataset.editSubbill);
		});
	});

	document.querySelectorAll("[data-delete-subbill]").forEach(button => {
		button.addEventListener("click", () => {
			deleteSubBill(button.dataset.deleteSubbill);
		});
	});
}

function handleJobSubmit(event) {
	event.preventDefault();

	const editingJobId = document.getElementById("editingJobId").value;

	const jobData = {
		name: document.getElementById("jobName").value.trim(),
		customerName: document.getElementById("customerName").value.trim(),
		status: document.getElementById("jobStatus").value,
		notes: document.getElementById("jobNotes").value.trim()
	};

	if (editingJobId) {
		const job = getJobById(editingJobId);

		if (job) {
			job.name = jobData.name;
			job.customerName = jobData.customerName;
			job.status = jobData.status;
			job.notes = jobData.notes;
			job.updatedAt = new Date().toISOString();
			selectedJobId = job.id;
		}

		cancelJobEdit();
	} else {
		const newJob = {
			id: makeId("job"),
			...jobData,
			createdAt: new Date().toISOString()
		};

		appData.jobs.push(newJob);
		selectedJobId = newJob.id;
		document.getElementById("jobForm").reset();
	}

	saveData();
	renderApp();
}

function handleSubBillSubmit(event) {
	event.preventDefault();

	const editingSubBillId = document.getElementById("editingSubBillId").value;

	const grossAmount = numberValue(document.getElementById("subGrossAmount").value);
	const retainagePercent = numberValue(document.getElementById("subRetainagePercent").value);
	const netAmount = calculateNetAmount(grossAmount, retainagePercent);

	const subBillData = {
		jobId: document.getElementById("subBillJob").value,
		subcontractor: document.getElementById("subcontractor").value.trim(),
		invoiceNumber: document.getElementById("invoiceNumber").value.trim(),
		billMonth: document.getElementById("billMonth").value,
		billDate: document.getElementById("billDate").value,
		grossAmount,
		retainagePercent,
		netAmount,
		paid: document.getElementById("subPaid").value,
		paymentDate: document.getElementById("subPaymentDate").value,
		notes: document.getElementById("subNotes").value.trim()
	};

	if (editingSubBillId) {
		const bill = getSubBillById(editingSubBillId);

		if (bill) {
			Object.assign(bill, subBillData, {
				updatedAt: new Date().toISOString()
			});

			selectedJobId = bill.jobId;
		}

		cancelSubBillEdit();
	} else {
		const newSubBill = {
			id: makeId("subbill"),
			...subBillData,
			createdAt: new Date().toISOString()
		};

		appData.subBills.push(newSubBill);
		selectedJobId = newSubBill.jobId;

		document.getElementById("subBillForm").reset();
		document.getElementById("subRetainagePercent").value = 5;
	}

	saveData();
	renderApp();
}

function handlePayAppSubmit(event) {
	event.preventDefault();

	const editingPayAppId = document.getElementById("editingPayAppId").value;

	const grossAmount = numberValue(document.getElementById("payAppGrossAmount").value);
	const retainagePercent = numberValue(document.getElementById("payAppRetainagePercent").value);
	const netExpected = calculateNetAmount(grossAmount, retainagePercent);

	const payAppData = {
		jobId: document.getElementById("payAppJob").value,
		payAppNumber: document.getElementById("payAppNumber").value.trim(),
		billingMonth: document.getElementById("payAppMonth").value,
		dateSent: document.getElementById("payAppDateSent").value,
		grossAmount,
		retainagePercent,
		netExpected,
		paid: document.getElementById("payAppPaid").value,
		paymentDate: document.getElementById("payAppPaymentDate").value,
		notes: document.getElementById("payAppNotes").value.trim()
	};

	if (editingPayAppId) {
		const payApp = getPayAppById(editingPayAppId);

		if (payApp) {
			Object.assign(payApp, payAppData, {
				updatedAt: new Date().toISOString()
			});

			selectedJobId = payApp.jobId;
		}

		cancelPayAppEdit();
	} else {
		const newPayApp = {
			id: makeId("payapp"),
			...payAppData,
			createdAt: new Date().toISOString()
		};

		appData.payApps.push(newPayApp);
		selectedJobId = newPayApp.jobId;

		document.getElementById("payAppForm").reset();
		document.getElementById("payAppRetainagePercent").value = 0;
	}

	saveData();
	renderApp();
}

function startEditJob(jobId) {
	const job = getJobById(jobId);

	if (!job) {
		return;
	}

	selectedJobId = job.id;

	document.getElementById("editingJobId").value = job.id;
	document.getElementById("jobName").value = job.name;
	document.getElementById("customerName").value = job.customerName;
	document.getElementById("jobStatus").value = job.status;
	document.getElementById("jobNotes").value = job.notes || "";

	document.getElementById("jobFormTitle").textContent = "Edit Job";
	document.getElementById("jobSubmitBtn").textContent = "Save Job Changes";
	document.getElementById("cancelJobEditBtn").classList.remove("hidden");

	document.getElementById("jobForm").scrollIntoView({
		behavior: "smooth",
		block: "start"
	});

	renderApp();
}

function cancelJobEdit() {
	document.getElementById("editingJobId").value = "";
	document.getElementById("jobForm").reset();

	document.getElementById("jobFormTitle").textContent = "Add Job";
	document.getElementById("jobSubmitBtn").textContent = "Add Job";
	document.getElementById("cancelJobEditBtn").classList.add("hidden");
}

function startEditSubBill(subBillId) {
	const bill = getSubBillById(subBillId);

	if (!bill) {
		return;
	}

	selectedJobId = bill.jobId;

	document.getElementById("editingSubBillId").value = bill.id;
	document.getElementById("subBillJob").value = bill.jobId;
	document.getElementById("subcontractor").value = bill.subcontractor;
	document.getElementById("invoiceNumber").value = bill.invoiceNumber || "";
	document.getElementById("billMonth").value = bill.billMonth;
	document.getElementById("billDate").value = bill.billDate;
	document.getElementById("subGrossAmount").value = bill.grossAmount;
	document.getElementById("subRetainagePercent").value = bill.retainagePercent;
	document.getElementById("subPaid").value = bill.paid;
	document.getElementById("subPaymentDate").value = bill.paymentDate || "";
	document.getElementById("subNotes").value = bill.notes || "";

	document.getElementById("subBillFormTitle").textContent = "Edit Sub Bill";
	document.getElementById("subBillSubmitBtn").textContent = "Save Sub Bill Changes";
	document.getElementById("cancelSubBillEditBtn").classList.remove("hidden");

	document.getElementById("subBillForm").scrollIntoView({
		behavior: "smooth",
		block: "start"
	});

	renderApp();
}

function cancelSubBillEdit() {
	document.getElementById("editingSubBillId").value = "";
	document.getElementById("subBillForm").reset();
	document.getElementById("subRetainagePercent").value = 5;

	document.getElementById("subBillFormTitle").textContent = "Add Sub Bill";
	document.getElementById("subBillSubmitBtn").textContent = "Add Sub Bill";
	document.getElementById("cancelSubBillEditBtn").classList.add("hidden");
}

function startEditPayApp(payAppId) {
	const payApp = getPayAppById(payAppId);

	if (!payApp) {
		return;
	}

	selectedJobId = payApp.jobId;

	document.getElementById("editingPayAppId").value = payApp.id;
	document.getElementById("payAppJob").value = payApp.jobId;
	document.getElementById("payAppNumber").value = payApp.payAppNumber;
	document.getElementById("payAppMonth").value = payApp.billingMonth;
	document.getElementById("payAppDateSent").value = payApp.dateSent;
	document.getElementById("payAppGrossAmount").value = payApp.grossAmount;
	document.getElementById("payAppRetainagePercent").value = payApp.retainagePercent;
	document.getElementById("payAppPaid").value = payApp.paid;
	document.getElementById("payAppPaymentDate").value = payApp.paymentDate || "";
	document.getElementById("payAppNotes").value = payApp.notes || "";

	document.getElementById("payAppFormTitle").textContent = "Edit Pay App";
	document.getElementById("payAppSubmitBtn").textContent = "Save Pay App Changes";
	document.getElementById("cancelPayAppEditBtn").classList.remove("hidden");

	document.getElementById("payAppForm").scrollIntoView({
		behavior: "smooth",
		block: "start"
	});

	renderApp();
}

function cancelPayAppEdit() {
	document.getElementById("editingPayAppId").value = "";
	document.getElementById("payAppForm").reset();
	document.getElementById("payAppRetainagePercent").value = 0;

	document.getElementById("payAppFormTitle").textContent = "Add Pay App";
	document.getElementById("payAppSubmitBtn").textContent = "Add Pay App";
	document.getElementById("cancelPayAppEditBtn").classList.add("hidden");
}

function deleteJob(jobId) {
	const job = getJobById(jobId);

	if (!job) {
		return;
	}

	const confirmed = confirm(`Delete "${job.name}" and all related pay apps and sub bills?`);

	if (!confirmed) {
		return;
	}

	appData.jobs = appData.jobs.filter(job => job.id !== jobId);
	appData.subBills = appData.subBills.filter(bill => bill.jobId !== jobId);
	appData.payApps = appData.payApps.filter(payApp => payApp.jobId !== jobId);

	if (selectedJobId === jobId) {
		selectedJobId = null;
	}

	saveData();
	renderApp();
}

function deleteSubBill(subBillId) {
	const confirmed = confirm("Delete this sub bill?");

	if (!confirmed) {
		return;
	}

	appData.subBills = appData.subBills.filter(bill => bill.id !== subBillId);

	saveData();
	renderApp();
}

function deletePayApp(payAppId) {
	const confirmed = confirm("Delete this pay app?");

	if (!confirmed) {
		return;
	}

	appData.payApps = appData.payApps.filter(payApp => payApp.id !== payAppId);

	saveData();
	renderApp();
}

function loadSampleData() {
	const confirmed = confirm("Load sample data? This will replace your current local data.");

	if (!confirmed) {
		return;
	}

	const jobOneId = makeId("job");
	const jobTwoId = makeId("job");
	const jobThreeId = makeId("job");

	appData = {
		jobs: [{
				id: jobOneId,
				name: "Edmond School Remodel",
				customerName: "Edmond Public Schools",
				status: "Waiting on Customer Payment",
				notes: "May pay app has been sent. Subs are entered but should not be paid until customer payment arrives.",
				createdAt: new Date().toISOString()
			},
			{
				id: jobTwoId,
				name: "Cushing Office Buildout",
				customerName: "Cushing Energy Group",
				status: "Ready to Pay Subs",
				notes: "Customer has paid. Need to finish paying remaining subs tied to this pay app.",
				createdAt: new Date().toISOString()
			},
			{
				id: jobThreeId,
				name: "OKC Warehouse Repairs",
				customerName: "Metro Warehouse LLC",
				status: "Closed",
				notes: "Customer paid and subs paid. Good example of a clean completed job.",
				createdAt: new Date().toISOString()
			}
		],

		subBills: [{
				id: makeId("subbill"),
				jobId: jobOneId,
				subcontractor: "ABC Concrete",
				invoiceNumber: "INV-1001",
				billMonth: "2026-05",
				billDate: "2026-05-18",
				grossAmount: 18000,
				retainagePercent: 5,
				netAmount: 17100,
				paid: "no",
				paymentDate: "",
				notes: "Concrete work for May.",
				createdAt: new Date().toISOString()
			},
			{
				id: makeId("subbill"),
				jobId: jobOneId,
				subcontractor: "Sooner Electric",
				invoiceNumber: "SE-542",
				billMonth: "2026-05",
				billDate: "2026-05-22",
				grossAmount: 12500,
				retainagePercent: 5,
				netAmount: 11875,
				paid: "no",
				paymentDate: "",
				notes: "Electrical rough-in.",
				createdAt: new Date().toISOString()
			},
			{
				id: makeId("subbill"),
				jobId: jobTwoId,
				subcontractor: "Red Dirt Drywall",
				invoiceNumber: "RD-773",
				billMonth: "2026-05",
				billDate: "2026-05-16",
				grossAmount: 9000,
				retainagePercent: 5,
				netAmount: 8550,
				paid: "yes",
				paymentDate: "2026-06-02",
				notes: "Already paid after customer payment came in.",
				createdAt: new Date().toISOString()
			},
			{
				id: makeId("subbill"),
				jobId: jobTwoId,
				subcontractor: "Tulsa Paint Co.",
				invoiceNumber: "TPC-221",
				billMonth: "2026-05",
				billDate: "2026-05-24",
				grossAmount: 6500,
				retainagePercent: 5,
				netAmount: 6175,
				paid: "no",
				paymentDate: "",
				notes: "Waiting to pay.",
				createdAt: new Date().toISOString()
			},
			{
				id: makeId("subbill"),
				jobId: jobThreeId,
				subcontractor: "Metro Roofing",
				invoiceNumber: "MR-444",
				billMonth: "2026-04",
				billDate: "2026-04-21",
				grossAmount: 11000,
				retainagePercent: 5,
				netAmount: 10450,
				paid: "yes",
				paymentDate: "2026-05-03",
				notes: "Paid in full net of retainage.",
				createdAt: new Date().toISOString()
			}
		],

		payApps: [{
				id: makeId("payapp"),
				jobId: jobOneId,
				payAppNumber: "Pay App #4",
				billingMonth: "2026-05",
				dateSent: "2026-05-30",
				grossAmount: 42000,
				retainagePercent: 0,
				netExpected: 42000,
				paid: "no",
				paymentDate: "",
				notes: "Expected to be paid at the start of June.",
				createdAt: new Date().toISOString()
			},
			{
				id: makeId("payapp"),
				jobId: jobTwoId,
				payAppNumber: "Pay App #2",
				billingMonth: "2026-05",
				dateSent: "2026-05-28",
				grossAmount: 27500,
				retainagePercent: 0,
				netExpected: 27500,
				paid: "yes",
				paymentDate: "2026-06-01",
				notes: "Customer paid. Subs can be paid from this job money.",
				createdAt: new Date().toISOString()
			},
			{
				id: makeId("payapp"),
				jobId: jobThreeId,
				payAppNumber: "Pay App #1",
				billingMonth: "2026-04",
				dateSent: "2026-04-30",
				grossAmount: 19000,
				retainagePercent: 0,
				netExpected: 19000,
				paid: "yes",
				paymentDate: "2026-05-01",
				notes: "Closed job.",
				createdAt: new Date().toISOString()
			}
		]
	};

	selectedJobId = jobOneId;

	cancelJobEdit();
	cancelSubBillEdit();
	cancelPayAppEdit();

	saveData();
	renderApp();
}

function clearAllData() {
	const confirmed = confirm("Clear all Box Job Tracker data from this browser?");

	if (!confirmed) {
		return;
	}

	appData = {
		jobs: [],
		subBills: [],
		payApps: []
	};

	selectedJobId = null;

	cancelJobEdit();
	cancelSubBillEdit();
	cancelPayAppEdit();

	saveData();
	renderApp();
}

function setupViewButtons() {
	document.querySelectorAll(".view-btn").forEach(button => {
		button.addEventListener("click", () => {
			currentView = button.dataset.view;

			document.querySelectorAll(".view-btn").forEach(otherButton => {
				otherButton.classList.remove("active");
			});

			button.classList.add("active");

			renderApp();
		});
	});
}

function renderApp() {
	renderSummary();
	renderJobSelectOptions();
	renderJobsList();
	renderSelectedJobDetail();
}

function setupEventListeners() {
	document.getElementById("jobForm").addEventListener("submit", handleJobSubmit);
	document.getElementById("subBillForm").addEventListener("submit", handleSubBillSubmit);
	document.getElementById("payAppForm").addEventListener("submit", handlePayAppSubmit);

	document.getElementById("cancelJobEditBtn").addEventListener("click", cancelJobEdit);
	document.getElementById("cancelSubBillEditBtn").addEventListener("click", cancelSubBillEdit);
	document.getElementById("cancelPayAppEditBtn").addEventListener("click", cancelPayAppEdit);

	document.getElementById("seedDataBtn").addEventListener("click", loadSampleData);
	document.getElementById("clearDataBtn").addEventListener("click", clearAllData);

	document.getElementById("jobSearchInput").addEventListener("input", renderJobsList);

	setupViewButtons();
}

loadData();
setupEventListeners();
renderApp();