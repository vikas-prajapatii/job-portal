import { useEffect, useRef } from "react"
import { Link, useNavigate } from "react-router-dom"
import { useDispatch, useSelector } from "react-redux"
import { ArrowLeft, Building2, ArrowRight, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import JobForm from "@/components/employer/jobs/JobForm"
import { fetchMyCompany } from "@/store/company/companyThunk"

export default function CreateJob() {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { myCompany, isMyCompanyLoading } = useSelector((s) => s.company)
  const fetchedRef = useRef(false)

  useEffect(() => {
    if (!myCompany && !fetchedRef.current) {
      fetchedRef.current = true
      dispatch(fetchMyCompany())
    }
  }, [dispatch, myCompany])

  return (
    <div className="space-y-5">
      {/* Back + heading */}
      <div>
        <Link
          to="/employer/jobs"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-3 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> Back to Jobs
        </Link>
        <h1 className="text-2xl font-bold text-foreground">Post a New Job</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Fill in the details below. You can save a draft and publish later.
        </p>
      </div>

      {isMyCompanyLoading ? (
        <div className="flex items-center justify-center py-20 text-muted-foreground gap-2">
          <Loader2 className="h-5 w-5 animate-spin" />
          <span>Checking your company profile…</span>
        </div>
      ) : !myCompany ? (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-8 text-center max-w-xl mx-auto my-8 space-y-4">
          <div className="h-14 w-14 rounded-2xl bg-amber-500/20 flex items-center justify-center mx-auto">
            <Building2 className="h-7 w-7 text-amber-400" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold text-foreground">Company Profile Required</h2>
            <p className="text-sm text-muted-foreground">
              Before posting or publishing jobs, please create your Company Profile so candidates can see your company details and brand.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Button variant="outline" onClick={() => navigate("/employer/jobs")}>
              Back to Jobs
            </Button>
            <Button
              onClick={() => navigate("/employer/company")}
              className="bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5"
            >
              Set Up Company Profile
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      ) : (
        <JobForm />
      )}
    </div>
  )
}
