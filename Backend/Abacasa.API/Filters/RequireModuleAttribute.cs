using Abacasa.Application.Common.Localization;
using Abacasa.Application.Common.Results;
using Abacasa.Application.Features.Households.Common;
using Abacasa.Application.Interfaces;
using Abacasa.Domain.Common.Enums;
using Abacasa.Domain.Common.Interfaces;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace Abacasa.API.Filters;

/// <summary>
/// Requires an optional module of the active household (HouseholdModule). When it is off every action of the
/// controller returns 403 (same error shape as BaseController.HandleResult). Runs after authorization.
/// </summary>
public class RequireModuleAttribute : TypeFilterAttribute
{
    public RequireModuleAttribute(HouseholdModule module) : base(typeof(ModuleFilter))
    {
        Arguments = new object[] { module };
    }

    private sealed class ModuleFilter : IAsyncActionFilter
    {
        private readonly HouseholdModule _module;
        private readonly IUnitOfWork _unitOfWork;
        private readonly ICurrentUserService _currentUserService;
        private readonly IJsonStringLocalizer _localizer;

        public ModuleFilter(HouseholdModule module, IUnitOfWork unitOfWork, ICurrentUserService currentUserService, IJsonStringLocalizer localizer)
        {
            _module = module;
            _unitOfWork = unitOfWork;
            _currentUserService = currentUserService;
            _localizer = localizer;
        }

        public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
        {
            if (!await HouseholdModules.IsEnabledAsync(_unitOfWork, _currentUserService, _module))
            {
                context.Result = new ObjectResult(new
                {
                    success = false,
                    error = ErrorResponse.FromError(HouseholdModules.DisabledError(_localizer))
                })
                { StatusCode = StatusCodes.Status403Forbidden };
                return;
            }

            await next();
        }
    }
}
