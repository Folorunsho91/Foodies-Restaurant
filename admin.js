const exportBtn = document.getElementById("exportBtn");

if (exportBtn) {
    exportBtn.addEventListener("click", () => {
        window.location.href = "/api/signups/export";
    });
}

// ======================================
// FOODIES BRANCH MANAGEMENT
// ======================================

const branchList = document.getElementById("branchList");
const branchMessage = document.getElementById("branchMessage");

const showAddBranchBtn = document.getElementById("showAddBranchBtn");
const addBranchForm = document.getElementById("addBranchForm");
const saveBranchBtn = document.getElementById("saveBranchBtn");
const cancelBranchBtn = document.getElementById("cancelBranchBtn");

// Safely display text received from the server
function escapeBranchText(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

// LOAD ALL BRANCHES
async function loadFoodiesBranches() {
    if (!branchList) return;

    try {
        const response = await fetch("/api/admin/branches");
        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load branches.");
        }

        if (data.branches.length === 0) {
            branchList.innerHTML = "<p>No branches have been added yet.</p>";
            return;
        }

        branchList.innerHTML = `
            <div style="overflow-x:auto;">
                <table>
                    <thead>
                        <tr>
                            <th>Branch Name</th>
                            <th>Branch Code</th>
                            <th>Location</th>
                            <th>Status</th>
                            <th>Default</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${data.branches.map(branch => `
                            <tr>
                                <td>${escapeBranchText(branch.branchName)}</td>
                                <td>${escapeBranchText(branch.branchCode)}</td>
                                <td>
                                    ${escapeBranchText(branch.city)},
                                    ${escapeBranchText(branch.state)}
                                </td>
                                <td>${branch.isActive ? "Active" : "Inactive"}</td>
                                <td>${branch.isDefault ? "Yes" : "No"}</td>
                            </tr>
                        `).join("")}
                    </tbody>
                </table>
            </div>
        `;

    } catch (error) {
        console.error("Branch loading error:", error);
        branchList.innerHTML = "<p>Unable to load branches.</p>";
    }
}

// SHOW ADD BRANCH FORM
if (showAddBranchBtn && addBranchForm) {
    showAddBranchBtn.addEventListener("click", () => {
        addBranchForm.style.display = "block";
    });
}

// HIDE ADD BRANCH FORM
if (cancelBranchBtn && addBranchForm) {
    cancelBranchBtn.addEventListener("click", () => {
        addBranchForm.style.display = "none";
    });
}

// SAVE NEW BRANCH
if (saveBranchBtn) {
    saveBranchBtn.addEventListener("click", async () => {
        const branchData = {
            branchName: document.getElementById("branchName").value.trim(),
            branchCode: document.getElementById("branchCode").value.trim(),
            state: document.getElementById("branchState").value.trim(),
            city: document.getElementById("branchCity").value.trim(),
            address: document.getElementById("branchAddress").value.trim(),
            phone: document.getElementById("branchPhone").value.trim()
        };

        if (
            !branchData.branchName ||
            !branchData.branchCode ||
            !branchData.state ||
            !branchData.city
        ) {
            branchMessage.textContent =
                "Please fill in the branch name, code, state and city.";
            return;
        }

        try {
            saveBranchBtn.disabled = true;

            const response = await fetch("/api/admin/branches", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(branchData)
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to create branch.");
            }

            branchMessage.textContent = "Branch created successfully.";

            [
                "branchName",
                "branchCode",
                "branchState",
                "branchCity",
                "branchAddress",
                "branchPhone"
            ].forEach(id => {
                document.getElementById(id).value = "";
            });

            addBranchForm.style.display = "none";

            await loadFoodiesBranches();

        } catch (error) {
            branchMessage.textContent = error.message;
        } finally {
            saveBranchBtn.disabled = false;
        }
    });
}

// LOAD BRANCHES WHEN ADMIN DASHBOARD OPENS
loadFoodiesBranches();
